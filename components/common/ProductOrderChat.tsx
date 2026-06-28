"use client";

import { useState, useTransition, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { sendOrderMessage } from "@/actions/order-messages";
import { useRouter } from "next/navigation";

type Message = {
  id: string;
  senderId: string;
  message: string;
  messageType: string;
  createdAt: string;
  isMe: boolean;
  isBuyerMessage: boolean;
};

type Props = {
  orderId: string;
  initialMessages: Message[];
  currentUserId: string;
  viewerRole: "buyer" | "seller";
};

const MESSAGE_TYPE_LABEL: Record<string, string> = {
  dispute_comment: "Dispute",
  dispute_response: "Dispute Response",
  cancel_request: "Cancellation Request",
  cancel_response: "Cancellation Response",
  system: "System",
};

function messageStyle(type: string, isMe: boolean) {
  if (type === "dispute_comment") return "border-rose-200 bg-rose-50";
  if (type === "dispute_response") return "border-violet-200 bg-violet-50";
  if (type === "cancel_request" || type === "cancel_response") return "border-amber-200 bg-amber-50";
  if (type === "system") return "border-slate-200 bg-slate-50";
  return isMe ? "border-blue-200 bg-blue-50" : "border-slate-200 bg-white";
}

export default function ProductOrderChat({
  orderId,
  initialMessages,
  currentUserId: _currentUserId,
  viewerRole,
}: Props) {
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const send = () => {
    if (!text.trim()) return;
    setError("");
    const optimistic: Message = {
      id: crypto.randomUUID(),
      senderId: "me",
      message: text.trim(),
      messageType: "chat",
      createdAt: new Date().toISOString(),
      isMe: true,
      isBuyerMessage: viewerRole === "buyer",
    };
    setMessages((prev) => [...prev, optimistic]);
    const sent = text;
    setText("");

    startTransition(async () => {
      const result = await sendOrderMessage(orderId, sent);
      if (result.error) {
        setError(result.error);
        setMessages((prev) => prev.filter((m) => m.id !== optimistic.id));
        setText(sent);
      } else {
        router.refresh();
      }
    });
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
        {messages.length === 0 ? (
          <p className="text-center text-xs text-slate-400 py-8">
            No messages yet. Use this chat to coordinate with {viewerRole === "buyer" ? "the seller" : "the buyer"}.
          </p>
        ) : (
          messages.map((msg) => {
            const isSystem = msg.messageType !== "chat";
            return (
              <div
                key={msg.id}
                className={`rounded-xl border p-3 text-sm ${messageStyle(msg.messageType, msg.isMe)}`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-xs font-medium text-slate-600">
                    {isSystem
                      ? (MESSAGE_TYPE_LABEL[msg.messageType] ?? "System")
                      : msg.isMe
                        ? "You"
                        : viewerRole === "buyer"
                          ? "Seller"
                          : "Buyer"}
                  </span>
                  <span className="text-xs text-slate-400">
                    {new Date(msg.createdAt).toLocaleString("en-ZA", {
                      dateStyle: "short",
                      timeStyle: "short",
                    })}
                  </span>
                </div>
                <p className="text-slate-800 whitespace-pre-wrap">{msg.message}</p>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      <div className="space-y-2">
        <Textarea
          placeholder="Type a message…"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={2}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) send();
          }}
        />
        {error ? <p className="text-xs text-red-600">{error}</p> : null}
        <Button onClick={send} disabled={isPending || !text.trim()} className="w-full">
          {isPending ? "Sending…" : "Send Message"}
        </Button>
        <p className="text-center text-xs text-slate-400">Ctrl+Enter to send</p>
      </div>
    </div>
  );
}
