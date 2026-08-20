import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/src/db";
import {
  businesses,
  escrow_transactions,
  listing,
  profiles,
  quote_line_items,
  quotes,
  service_conversations,
  service_form_responses,
  service_form_submissions,
  service_messages,
  service_milestone_allocations,
  service_milestones,
} from "@/src/db/schema";
import { getSignedUrlForBucketFile, STORAGE_BUCKETS } from "@/src/lib/storage";
import { syncTradeSafeAllocationStates } from "@/src/lib/tradesafe-sync";

type MessageAttachment = {
  url: string;
  name: string;
  mimeType: string;
  kind: "image" | "document";
};

async function signMessageImages(
  messages: Array<{
    image_urls?: string[] | null;
    attachments?: MessageAttachment[] | null;
  }>,
) {
  return Promise.all(
    messages.map(async (message) => {
      const imageUrls = Array.isArray(message.image_urls)
        ? message.image_urls
        : [];

      const signedUrls = await Promise.all(
        imageUrls.map(async (imageUrl) => {
          try {
            return await getSignedUrlForBucketFile({
              bucket: STORAGE_BUCKETS.listingImages,
              filePathOrUrl: imageUrl,
            });
          } catch {
            return imageUrl.startsWith("http://") ||
              imageUrl.startsWith("https://")
              ? imageUrl
              : "";
          }
        }),
      );

      const attachments = Array.isArray(message.attachments)
        ? message.attachments
        : [];

      const signedAttachments = await Promise.all(
        attachments.map(async (attachment) => {
          try {
            const signedUrl = await getSignedUrlForBucketFile({
              bucket: STORAGE_BUCKETS.listingImages,
              filePathOrUrl: attachment.url,
            });
            return { ...attachment, url: signedUrl || attachment.url };
          } catch {
            return attachment;
          }
        }),
      );

      return {
        ...message,
        image_urls: signedUrls.filter(Boolean),
        attachments: signedAttachments,
      };
    }),
  );
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ conversationId: string }> },
) {
  try {
    const { conversationId } = await params;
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

    if (!user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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
      where: and(
        eq(businesses.id, conversation.business_id),
        eq(businesses.profiles_id, user.id),
      ),
    });

    if (!business) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const listingRecord = await db.query.listing.findFirst({
      where: eq(listing.id, conversation.listing_id),
    });

    const customerProfile = await db.query.profiles.findFirst({
      where: eq(profiles.id, conversation.customer_profile_id),
      columns: { name: true, surname: true, street: true, city: true, town: true, province: true, postalCode: true },
    });

    const messages = await db.query.service_messages.findMany({
      where: eq(service_messages.conversation_id, conversation.id),
      orderBy: [asc(service_messages.created_at)],
    });
    const signedMessages = await signMessageImages(
      messages as unknown as Parameters<typeof signMessageImages>[0],
    );

    const submissionRows = await db.query.service_form_submissions.findMany({
      where: eq(service_form_submissions.conversation_id, conversation.id),
      orderBy: [desc(service_form_submissions.submitted_at)],
    });

    const submissions = await Promise.all(
      submissionRows.map(async (submission) => {
        const responses = await db.query.service_form_responses.findMany({
          where: eq(service_form_responses.submission_id, submission.id),
        });

        return {
          ...submission,
          responses,
        };
      }),
    );

    const quoteRows = await db.query.quotes.findMany({
      where: eq(quotes.conversation_id, conversation.id),
      orderBy: [desc(quotes.created_at)],
    });

    const quoteIds = quoteRows.map((quote) => quote.id);
    const allocationRowsForSync =
      quoteIds.length > 0
        ? await db.query.service_milestone_allocations.findMany({
            where: inArray(service_milestone_allocations.quote_id, quoteIds),
          })
        : [];
    const milestoneIds = allocationRowsForSync.map(
      (allocation) => allocation.milestone_id,
    );
    const escrowRows =
      milestoneIds.length > 0
        ? await db.query.escrow_transactions.findMany({
            where: inArray(escrow_transactions.milestone_id, milestoneIds),
          })
        : [];
    const escrowByMilestoneId = new Map(
      escrowRows.map((row) => [row.milestone_id, row]),
    );

    const transactionIds = Array.from(
      new Set(
        [
          ...quoteRows.map((quote) =>
            (quote.tradesafe_transaction_id || "").trim(),
          ),
          ...allocationRowsForSync.map((allocation) =>
            (allocation.tradesafe_transaction_id || "").trim(),
          ),
        ].filter(Boolean),
      ),
    );

    if (transactionIds.length > 0) {
      try {
        await syncTradeSafeAllocationStates({ transactionIds });
      } catch (error) {
        console.error("Failed to sync TradeSafe allocation states:", error);
      }
    }

    const quoteCards = await Promise.all(
      quoteRows.map(async (quote) => {
        const [lineItems, milestones] = await Promise.all([
          db.query.quote_line_items.findMany({
            where: eq(quote_line_items.quote_id, quote.id),
            orderBy: [asc(quote_line_items.display_order)],
          }),
          db.query.service_milestones.findMany({
            where: eq(service_milestones.quote_id, quote.id),
            orderBy: [asc(service_milestones.display_order)],
          }),
        ]);
        const allocations =
          await db.query.service_milestone_allocations.findMany({
            where: eq(service_milestone_allocations.quote_id, quote.id),
            orderBy: [asc(service_milestone_allocations.sequence_number)],
          });

        return {
          ...quote,
          lineItems,
          milestones,
          allocations: allocations.map((allocation) => ({
            ...allocation,
            dispute_count:
              escrowByMilestoneId.get(allocation.milestone_id)?.dispute_count ??
              null,
            dispute_attempt_number:
              escrowByMilestoneId.get(allocation.milestone_id)
                ?.dispute_attempt_number ?? null,
            deadline: allocation.completed_at
              ? new Date(
                  new Date(allocation.completed_at).getTime() +
                    24 * 60 * 60 * 1000,
                ).toISOString()
              : null,
          })),
        };
      }),
    );

    return NextResponse.json({
      conversation,
      currentUserId: user.id,
      listingTitle: listingRecord?.title || "Service Conversation",
      messages: signedMessages,
      submissions,
      quotes: quoteCards,
      customerProfile: customerProfile ?? null,
      business: business
        ? { name: business.name, city: business.city, suburb: business.suburb }
        : null,
    });
  } catch (error) {
    console.error("Error fetching dashboard conversation detail:", error);
    return NextResponse.json(
      { error: "Failed to fetch conversation detail" },
      { status: 500 },
    );
  }
}
