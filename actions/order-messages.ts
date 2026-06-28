"use server";

import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import {
  businesses,
  escrow_transaction_messages,
  orders,
} from "@/src/db/schema";
import { and, eq } from "drizzle-orm";
import { addOrderChatMessage, findEscrowTransactionByOrderId } from "@/src/lib/escrow-transactions";
import { notifyNewMessage } from "@/src/lib/order-notifications";
import { revalidatePath } from "next/cache";

export async function sendOrderMessage(
  orderId: string,
  message: string,
): Promise<{ success?: string; error?: string }> {
  try {
    const supabase = await createClient();
    const { data: authData } = await supabase.auth.getUser();
    if (!authData?.user?.id) return { error: "Unauthenticated" };

    if (!message?.trim()) return { error: "Message cannot be empty" };

    const order = await db.query.orders.findFirst({
      where: eq(orders.id, orderId),
    });
    if (!order) return { error: "Order not found" };

    const userId = authData.user.id;
    const isBuyer = order.profile_id === userId;

    let isSeller = false;
    if (order.business_id) {
      const business = await db.query.businesses.findFirst({
        where: and(
          eq(businesses.id, order.business_id),
          eq(businesses.profiles_id, userId),
        ),
      });
      isSeller = !!business;
    }

    if (!isBuyer && !isSeller) {
      return { error: "Only the buyer or seller can send messages" };
    }

    const escrow = await findEscrowTransactionByOrderId(orderId);
    if (!escrow) return { error: "Escrow record not found for this order" };

    await addOrderChatMessage({
      transactionId: escrow.id,
      senderId: userId,
      message: message.trim(),
    });

    revalidatePath(`/dashboard/orders/${orderId}`);
    revalidatePath(`/customer-dashboard/orders/${orderId}`);

    notifyNewMessage(orderId, userId, message.trim()).catch(() => null);

    return { success: "Message sent" };
  } catch (error) {
    console.error("sendOrderMessage error:", error);
    return { error: error instanceof Error ? error.message : "Failed to send message" };
  }
}

export async function getOrderMessages(orderId: string) {
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData?.user?.id) return { error: "Unauthenticated", messages: [] };

  const order = await db.query.orders.findFirst({
    where: eq(orders.id, orderId),
  });
  if (!order) return { error: "Order not found", messages: [] };

  const userId = authData.user.id;
  const isBuyer = order.profile_id === userId;

  let isSeller = false;
  if (order.business_id) {
    const business = await db.query.businesses.findFirst({
      where: and(
        eq(businesses.id, order.business_id),
        eq(businesses.profiles_id, userId),
      ),
    });
    isSeller = !!business;
  }

  if (!isBuyer && !isSeller) return { error: "Unauthorized", messages: [] };

  const escrow = await findEscrowTransactionByOrderId(orderId);
  if (!escrow) return { messages: [] };

  const messages = await db.query.escrow_transaction_messages.findMany({
    where: eq(escrow_transaction_messages.transaction_id, escrow.id),
    orderBy: (msg, { asc }) => [asc(msg.created_at)],
  });

  return {
    messages: messages.map((m) => ({
      id: m.id,
      senderId: m.sender_id,
      message: m.message,
      messageType: m.message_type,
      createdAt: m.created_at,
      isMe: m.sender_id === userId,
      isBuyerMessage: m.sender_id === order.profile_id,
    })),
  };
}
