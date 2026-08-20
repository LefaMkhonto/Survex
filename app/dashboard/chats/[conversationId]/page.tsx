import { notFound } from "next/navigation";
import ServiceConversationDetail from "@/components/common/service-conversation-detail";
import { cookies } from "next/headers";

type Params = {
  params: Promise<{ conversationId: string }>;
};

export default async function DashboardConversationDetailPage({
  params,
}: Params) {
  const { conversationId } = await params;

  const cookieStore = await cookies();
  const cookieHeader = cookieStore
    .getAll()
    .map((cookie) => `${cookie.name}=${cookie.value}`)
    .join("; ");

  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
  const response = await fetch(
    `${baseUrl}/api/dashboard/chats/${conversationId}`,
    {
      headers: {
        Cookie: cookieHeader,
      },
      cache: "no-store",
    },
  );

  if (response.status === 401 || response.status === 404) {
    notFound();
  }

  if (!response.ok) {
    throw new Error("Failed to fetch conversation detail");
  }

  const {
    listingTitle,
    currentUserId,
    conversation,
    messages,
    submissions,
    quotes,
    customerProfile,
    business,
  } = await response.json();

  return (
    <ServiceConversationDetail
      conversationId={conversation.id}
      listingTitle={listingTitle}
      role="BUSINESS"
      currentUserId={currentUserId}
      messages={messages}
      submissions={submissions as any}
      quotes={quotes as any}
      customerProfile={customerProfile ?? null}
      business={business ?? null}
    />
  );
}
