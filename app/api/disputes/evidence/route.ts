import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import {
  arbitration_evidence,
  escrow_transactions,
} from "@/src/db/schema";
import { STORAGE_BUCKETS } from "@/src/lib/storage";
import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: authData } = await supabase.auth.getUser();
    if (!authData?.user?.id) {
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }

    const escrowTransactionId = request.nextUrl.searchParams.get("escrowTransactionId");
    if (!escrowTransactionId) {
      return NextResponse.json({ error: "Missing escrowTransactionId" }, { status: 400 });
    }

    const transaction = await db.query.escrow_transactions.findFirst({
      where: eq(escrow_transactions.id, escrowTransactionId),
    });
    if (!transaction) {
      return NextResponse.json({ error: "Transaction not found" }, { status: 404 });
    }

    const isBuyer = transaction.buyer_id === authData.user.id;
    const isSeller = transaction.seller_id === authData.user.id;
    if (!isBuyer && !isSeller) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const records = await db.query.arbitration_evidence.findMany({
      where: eq(arbitration_evidence.escrow_transaction_id, escrowTransactionId),
      orderBy: (e, { asc }) => [asc(e.created_at)],
    });

    // Generate signed URLs for each file
    const SIGNED_URL_EXPIRY = 60 * 60; // 1 hour
    const evidenceWithUrls = await Promise.all(
      records.map(async (record) => {
        const signedUrls: string[] = [];
        for (const path of record.file_paths ?? []) {
          const { data } = await supabase.storage
            .from(STORAGE_BUCKETS.disputeEvidence)
            .createSignedUrl(path, SIGNED_URL_EXPIRY);
          if (data?.signedUrl) signedUrls.push(data.signedUrl);
        }
        return {
          id: record.id,
          submitterRole: record.submitter_role,
          description: record.description,
          filePaths: record.file_paths ?? [],
          signedUrls,
          createdAt: record.created_at,
          isOwn: record.submitter_id === authData.user.id,
        };
      }),
    );

    return NextResponse.json({ evidence: evidenceWithUrls });
  } catch (error) {
    console.error("GET /api/disputes/evidence error:", error);
    return NextResponse.json({ error: "Failed to fetch evidence" }, { status: 500 });
  }
}

const MAX_FILES = 5;
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: authData } = await supabase.auth.getUser();

    if (!authData?.user?.id) {
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }

    const formData = await request.formData();
    const escrowTransactionId = formData.get("escrowTransactionId") as string;
    const submitterRole = formData.get("submitterRole") as "buyer" | "seller";
    const description = (formData.get("description") as string) || "";
    const rawFiles = formData.getAll("files") as File[];

    if (!escrowTransactionId || !submitterRole) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 },
      );
    }

    // Verify the caller is a participant in this escrow transaction
    const transaction = await db.query.escrow_transactions.findFirst({
      where: eq(escrow_transactions.id, escrowTransactionId),
    });

    if (!transaction) {
      return NextResponse.json(
        { error: "Escrow transaction not found" },
        { status: 404 },
      );
    }

    const isBuyer = transaction.buyer_id === authData.user.id;
    const isSeller = transaction.seller_id === authData.user.id;

    if (!isBuyer && !isSeller) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (submitterRole === "buyer" && !isBuyer) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (submitterRole === "seller" && !isSeller) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const ALLOWED_MIME_TYPES: Record<string, string> = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
      "application/pdf": "pdf",
    };

    // Upload files
    const filesToUpload = rawFiles.slice(0, MAX_FILES);
    const filePaths: string[] = [];

    for (const file of filesToUpload) {
      if (file.size > MAX_FILE_SIZE) continue;

      const ext = ALLOWED_MIME_TYPES[file.type];
      if (!ext) continue;

      const path = `${escrowTransactionId}/${submitterRole}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from(STORAGE_BUCKETS.disputeEvidence)
        .upload(path, file, { upsert: false });

      if (uploadError) {
        console.error("Evidence file upload error:", uploadError);
        continue;
      }

      filePaths.push(path);
    }

    // Save evidence record
    await db.insert(arbitration_evidence).values({
      escrow_transaction_id: escrowTransactionId,
      submitter_id: authData.user.id,
      submitter_role: submitterRole,
      description,
      file_paths: filePaths,
      created_at: new Date().toISOString(),
    });

    return NextResponse.json({ success: "Evidence submitted successfully" });
  } catch (error) {
    console.error("POST /api/disputes/evidence error:", error);
    return NextResponse.json(
      { error: "Failed to submit evidence" },
      { status: 500 },
    );
  }
}
