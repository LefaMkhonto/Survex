import { render } from "@react-email/render";
import WelcomeSurvexEmail from "@/lib/email/templates/welcome";
import { getResend, FROM } from "@/lib/email/resend";

export async function POST(request: Request) {
  try {
    const { firstName, email } = await request.json();
    const resend = getResend();
    if (!resend) {
      return Response.json({ success: true, skipped: true });
    }

    const html = await render(WelcomeSurvexEmail({ name: firstName }));
    const data = await resend.emails.send({
      from: FROM,
      to: [email],
      subject: "Welcome to Survex!",
      html,
    });

    return Response.json(data);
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
