"use server";

import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import {
  businesses,
  service_conversations,
  service_messages,
} from "@/src/db/schema";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { sendServiceMessageSchema } from "@/validation/service-chat";
import {
  STORAGE_BUCKETS,
  uploadPublicImageFromDataUrl,
} from "@/src/lib/storage";
import { sendServiceMessageNotification } from "@/lib/email/send-email";

export const sendServiceMessage = async (values: {
  conversationId: string;
  body?: string;
  imageDataUrls?: string[];
}): Promise<{ success?: string; error?: string }> => {
  const validatedFields = sendServiceMessageSchema.safeParse(values);

  if (!validatedFields.success) {
    return { error: "Invalid message payload" };
  }

  try {
    const supabase = await createClient();
    const { data: authData } = await supabase.auth.getUser();

    if (!authData?.user?.id) {
      return { error: "Unauthenticated" };
    }

    const conversation = await db.query.service_conversations.findFirst({
      where: eq(service_conversations.id, validatedFields.data.conversationId),
    });

    if (!conversation) {
      return { error: "Conversation not found" };
    }

    const business = await db.query.businesses.findFirst({
      where: eq(businesses.id, conversation.business_id),
    });

    const isCustomer = conversation.customer_profile_id === authData.user.id;
    const isBusiness = business?.profiles_id === authData.user.id;

    if (!isCustomer && !isBusiness) {
      return { error: "Forbidden" };
    }

    const imageUrls: string[] = [];
    for (const imageDataUrl of validatedFields.data.imageDataUrls || []) {
      const { publicUrl } = await uploadPublicImageFromDataUrl({
        supabase,
        bucket: STORAGE_BUCKETS.listingImages,
        folder: "chat-images",
        filePrefix: conversation.id,
        dataUrl: imageDataUrl,
      });

      imageUrls.push(publicUrl);
    }

    await db.insert(service_messages).values({
      conversation_id: conversation.id,
      sender_profile_id: authData.user.id,
      sender_role: isBusiness ? "BUSINESS" : "CUSTOMER",
      body: validatedFields.data.body || "",
      image_urls: imageUrls,
      created_at: new Date().toISOString(),
    });

    sendServiceMessageNotification({
      conversationId: conversation.id,
      senderProfileId: authData.user.id,
      senderRole: isBusiness ? "BUSINESS" : "CUSTOMER",
      messageBody: validatedFields.data.body || "",
    }).catch(() => null);

    await db
      .update(service_conversations)
      .set({
        latest_message_at: new Date().toISOString(),
        first_customer_message_at:
          isCustomer && !conversation.first_customer_message_at
            ? new Date().toISOString()
            : conversation.first_customer_message_at,
        first_business_reply_at:
          isBusiness && !conversation.first_business_reply_at
            ? new Date().toISOString()
            : conversation.first_business_reply_at,
        updated_at: new Date().toISOString(),
      })
      .where(eq(service_conversations.id, conversation.id));

    revalidatePath("/dashboard/chats");
    revalidatePath("/customer-dashboard");

    return { success: "Message sent" };
  } catch (error) {
    console.error("sendServiceMessage error", error);
    return { error: "Failed to send message" };
  }
};
