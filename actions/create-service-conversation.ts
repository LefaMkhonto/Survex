"use server";

import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import {
  business_sections,
  businesses,
  listing,
  service_conversations,
} from "@/src/db/schema";
import { and, eq } from "drizzle-orm";
import { createServiceConversationSchema } from "@/validation/service-chat";
import { revalidatePath } from "next/cache";
import { isListingVisible } from "@/src/lib/store-visibility";

export const createServiceConversation = async (values: {
  listingId: string;
}): Promise<{ success?: string; error?: string; conversationId?: string }> => {
  const validatedFields = createServiceConversationSchema.safeParse(values);

  if (!validatedFields.success) {
    return { error: "Invalid fields" };
  }

  try {
    const supabase = await createClient();
    const { data: authData } = await supabase.auth.getUser();

    if (!authData?.user?.id) {
      return { error: "Unauthenticated" };
    }

    const listingRecord = await db.query.listing.findFirst({
      where: eq(listing.id, validatedFields.data.listingId),
    });

    if (!listingRecord?.business_id) {
      return { error: "Service not found" };
    }

    const section = listingRecord.business_section_id
      ? await db.query.business_sections.findFirst({
          where: eq(business_sections.id, listingRecord.business_section_id),
        })
      : null;

    const listingType = (listingRecord.type || "").toLowerCase();
    const sectionType = (section?.type || "").toLowerCase();

    if (listingType !== "service" && sectionType !== "service") {
      return {
        error: "Conversations can only be started for service listings",
      };
    }

    const existingConversation = await db.query.service_conversations.findFirst(
      {
        where: and(
          eq(service_conversations.listing_id, listingRecord.id),
          eq(service_conversations.customer_profile_id, authData.user.id),
        ),
      },
    );

    if (existingConversation) {
      return {
        success: "Conversation already exists",
        conversationId: existingConversation.id,
      };
    }

    // New enquiries only for services customers can actually see (available,
    // with an active request form). Existing chats above stay reachable.
    if (!(await isListingVisible(listingRecord.id))) {
      return { error: "This service isn't taking bookings right now." };
    }

    const business = await db.query.businesses.findFirst({
      where: eq(businesses.id, listingRecord.business_id),
    });

    if (!business) {
      return { error: "Business not found" };
    }

    const created = await db
      .insert(service_conversations)
      .values({
        listing_id: listingRecord.id,
        business_id: listingRecord.business_id,
        customer_profile_id: authData.user.id,
        latest_message_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .returning({ id: service_conversations.id });

    revalidatePath("/dashboard/chats");
    revalidatePath("/customer-dashboard");

    return {
      success: "Conversation started",
      conversationId: created[0]?.id,
    };
  } catch (error) {
    console.error("createServiceConversation error", error);
    return { error: "Failed to start conversation" };
  }
};
