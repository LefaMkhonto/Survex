import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { db } from "@/src/db";
import {
  businesses,
  service_conversations,
  service_form_responses,
  service_form_submissions,
} from "@/src/db/schema";
import { desc, eq } from "drizzle-orm";
import { submitServiceForm } from "@/actions/submit-service-form";
import { submitServiceFormAndStartConversation } from "@/actions/submit-service-form-and-start-conversation";

async function getCurrentUserId() {
  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll() {},
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  return user?.id || null;
}

export async function GET(request: NextRequest) {
  try {
    const userId = await getCurrentUserId();

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const conversationId = request.nextUrl.searchParams.get("conversationId");

    if (!conversationId) {
      return NextResponse.json(
        { error: "conversationId is required" },
        { status: 400 },
      );
    }

    const conversation = await db.query.service_conversations.findFirst({
      where: eq(service_conversations.id, conversationId),
    });

    if (!conversation) {
      return NextResponse.json(
        { error: "Conversation not found" },
        { status: 404 },
      );
    }

    const business = await db.query.businesses.findFirst({
      where: eq(businesses.id, conversation.business_id),
    });

    const isAllowed =
      conversation.customer_profile_id === userId ||
      business?.profiles_id === userId;

    if (!isAllowed) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const submissions = await db.query.service_form_submissions.findMany({
      where: eq(service_form_submissions.conversation_id, conversationId),
      orderBy: [desc(service_form_submissions.submitted_at)],
    });

    const submissionsWithResponses = await Promise.all(
      submissions.map(async (submission) => {
        const responses = await db.query.service_form_responses.findMany({
          where: eq(service_form_responses.submission_id, submission.id),
        });

        return {
          ...submission,
          responses,
        };
      }),
    );

    return NextResponse.json({ submissions: submissionsWithResponses });
  } catch (error) {
    console.error("GET /api/service/forms/submissions error", error);
    return NextResponse.json(
      { error: "Failed to fetch submissions" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const isStartConversationPayload = Boolean(body?.listingId && body?.formId);
    const result = isStartConversationPayload
      ? await submitServiceFormAndStartConversation(body)
      : await submitServiceForm(body);

    if (result.error) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("POST /api/service/forms/submissions error", error);
    return NextResponse.json(
      { error: "Failed to submit form" },
      { status: 500 },
    );
  }
}
