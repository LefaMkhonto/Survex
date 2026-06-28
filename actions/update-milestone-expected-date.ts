"use server";

import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import {
  businesses,
  quotes,
  service_conversations,
  service_messages,
  service_milestones,
} from "@/src/db/schema";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

export const updateMilestoneExpectedDate = async (values: {
  milestoneId: string;
  expectedDate: string;
}) => {
  try {
    const supabase = await createClient();
    const { data: authData } = await supabase.auth.getUser();

    if (!authData?.user?.id) {
      return { error: "Unauthenticated" };
    }

    const milestone = await db.query.service_milestones.findFirst({
      where: eq(service_milestones.id, values.milestoneId),
    });

    if (!milestone) {
      return { error: "Milestone not found" };
    }

    const quote = await db.query.quotes.findFirst({
      where: eq(quotes.id, milestone.quote_id),
    });

    if (!quote) {
      return { error: "Quote not found" };
    }

    const conversation = await db.query.service_conversations.findFirst({
      where: eq(service_conversations.id, quote.conversation_id),
    });

    if (!conversation) {
      return { error: "Conversation not found" };
    }

    const business = await db.query.businesses.findFirst({
      where: and(
        eq(businesses.id, conversation.business_id),
        eq(businesses.profiles_id, authData.user.id),
      ),
    });

    if (!business) {
      return { error: "Only the business owner can update milestone dates" };
    }

    await db
      .update(service_milestones)
      .set({
        expected_date: values.expectedDate,
        updated_at: new Date().toISOString(),
      })
      .where(eq(service_milestones.id, milestone.id));

    await db.insert(service_messages).values({
      conversation_id: conversation.id,
      sender_profile_id: authData.user.id,
      sender_role: "BUSINESS",
      body: `Milestone date updated: ${milestone.title} is now expected on ${new Date(values.expectedDate).toLocaleDateString()}.`,
    });

    revalidatePath("/dashboard/milestones");
    revalidatePath("/dashboard/chats");
    revalidatePath("/customer-dashboard");
    revalidatePath(`/dashboard/chats/${conversation.id}`);
    revalidatePath(`/customer-dashboard/chats/${conversation.id}`);

    return { success: "Milestone date updated" };
  } catch (error) {
    console.error("updateMilestoneExpectedDate error", error);
    return { error: "Failed to update milestone date" };
  }
};
