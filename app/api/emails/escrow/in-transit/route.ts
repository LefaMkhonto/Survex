import { Resend } from "resend";
import { render } from "@react-email/render";
import EscrowInTransitEmail from "@/components/emails/escrow-in-transit";

const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null;

export async function POST(request: Request) {
  try {
    const { email, transactionId } = await request.json();

    if (!resend) {
      return Response.json({ success: true, skipped: true });
    }

    const html = await render(EscrowInTransitEmail({ transactionId }));
    const data = await resend.emails.send({
      from: "Survex <admin@survex.co.za>",
      to: email,
      subject: "Your order is on its way",
      html,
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

