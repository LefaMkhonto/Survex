import { Resend } from "resend";
import EscrowDisputeEmail from "@/components/emails/escrow-dispute";

const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null;

export async function POST(request: Request) {
  try {
    const { email, transactionId } = await request.json();

    if (!resend) {
      return Response.json({ success: true, skipped: true });
    }

    const data = await resend.emails.send({
      from: "Survex Escrow <onboarding@resend.dev>",
      to: "mkhontolefa90@gmail.com",
      subject: "A dispute was opened on your escrow transaction",
      react: EscrowDisputeEmail({ transactionId }),
    });

    return Response.json({ success: true, data });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error ? error.message : "Unknown error occurred",
      },
      { status: 500 },
    );
  }
}
