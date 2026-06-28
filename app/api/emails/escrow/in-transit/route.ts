import { Resend } from "resend";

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
      from: "Survex <onboarding@resend.dev>",
      to: email,
      subject: "Your order is on its way",
      html: `
        <p>Good news — the seller has dispatched your order.</p>
        <p>You will be notified once the seller confirms delivery. At that point you will have 24 hours to accept or dispute.</p>
        <p>Order reference: <strong>${transactionId}</strong></p>
        <p>Visit your dashboard to track the order and see any courier details the seller provided.</p>
      `,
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
