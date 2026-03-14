import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function CustomerOnboardingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const { data: userData, error } = await supabase.auth.getUser();

  if (error || !userData.user) {
    redirect("/login");
  }

  return <>{children}</>;
}
