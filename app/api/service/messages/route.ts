import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { db } from "@/src/db";
import {
  businesses,
  service_conversations,
  service_messages,
} from "@/src/db/schema";
import { and, asc, eq } from "drizzle-orm";
import { sendServiceMessage } from "@/actions/send-service-message";
import { getSignedUrlForBucketFile, STORAGE_BUCKETS } from "@/src/lib/storage";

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

    const messages = await db.query.service_messages.findMany({
      where: eq(service_messages.conversation_id, conversationId),
      orderBy: [asc(service_messages.created_at)],
    });

    const signedMessages = await signMessageImages(
      messages as unknown as Parameters<typeof signMessageImages>[0],
    );

    return NextResponse.json({ messages: signedMessages });
  } catch (error) {
    console.error("GET /api/service/messages error", error);
    return NextResponse.json(
      { error: "Failed to fetch messages" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const result = await sendServiceMessage({
      conversationId: body.conversationId,
      body: body.body,
      attachments: body.attachments,
    });

    if (result.error) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("POST /api/service/messages error", error);
    return NextResponse.json(
      { error: "Failed to send message" },
      { status: 500 },
    );
  }
}
