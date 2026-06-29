import { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import { profiles } from "@/src/db/schema";
import { eq } from "drizzle-orm";
import ChangeUsernameForm from "@/components/forms/changeUsernameForm";

export const metadata: Metadata = {
  title: "Change Username",
};

export default async function ChangeUsernamePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const dbUser = await db.query.profiles.findFirst({
    where: eq(profiles.id, user.id),
    columns: { name: true, surname: true },
  });

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-4xl mx-auto p-6 space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Change Username
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Update your name and surname
          </p>
        </div>
        <ChangeUsernameForm
          name={dbUser?.name ?? ""}
          surname={dbUser?.surname ?? ""}
        />
      </div>
    </div>
  );
}
