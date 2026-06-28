import { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import { profiles } from "@/src/db/schema";
import { eq } from "drizzle-orm";
import CompleteProfileForm from "@/components/forms/CompleteProfileForm";

export const metadata: Metadata = {
  title: "Complete Your Profile",
};

export default async function CompleteProfilePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const profile = await db.query.profiles.findFirst({
    where: eq(profiles.id, user.id),
    columns: { name: true, surname: true, phone_number: true },
  });

  return (
    <div className="flex items-center justify-center min-h-screen bg-white">
      <CompleteProfileForm
        defaultValues={{
          name: profile?.name || "",
          surname: profile?.surname || "",
          phone_number: profile?.phone_number || "",
        }}
      />
    </div>
  );
}
