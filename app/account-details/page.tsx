import { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import {
  profiles,
  genders,
  ethnicities,
  employment_statuses,
  provinces,
} from "@/src/db/schema";
import { asc, eq } from "drizzle-orm";
import PersonalInfoForm from "@/components/forms/PersonalInfoForm";
import EditCustomerProfileForm from "@/components/forms/EditCustomerProfileForm";
import { signOut } from "@/actions/sign-out";
import SignOutButton from "@/components/dashboard/SignOutButton";

export const metadata: Metadata = { title: "Account" };

export default async function AccountPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const [profile, genderList, ethnicityList, employmentList, provinceList] =
    await Promise.all([
      db.query.profiles.findFirst({
        where: eq(profiles.id, user.id),
        columns: {
          name: true,
          surname: true,
          phone_number: true,
          email: true,
          birthdate: true,
          gender: true,
          ethnicity: true,
          employment_status: true,
          street: true,
          city: true,
          town: true,
          province: true,
          postalCode: true,
        },
      }),
      db.select({ value: genders.value, label: genders.label }).from(genders).orderBy(asc(genders.display_order)),
      db.select({ value: ethnicities.value, label: ethnicities.label }).from(ethnicities).orderBy(asc(ethnicities.display_order)),
      db.select({ value: employment_statuses.value, label: employment_statuses.label }).from(employment_statuses).orderBy(asc(employment_statuses.display_order)),
      db.select({ value: provinces.value, label: provinces.label }).from(provinces).orderBy(asc(provinces.display_order)),
    ]);

  if (!profile) redirect("/login");

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-3xl mx-auto p-6 space-y-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Account</h1>
          <p className="text-sm text-slate-500 mt-1">Manage your personal details and preferences</p>
        </div>

        {/* ── Personal Info ── */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Personal Info</h2>
            <p className="text-sm text-slate-500">Your name and contact details</p>
          </div>
          <div className="text-sm text-slate-600">
            <span className="font-medium">Email: </span>
            {profile.email ?? user.email}
          </div>
          <PersonalInfoForm
            defaultValues={{
              name: profile.name ?? "",
              surname: profile.surname ?? "",
              phone_number: profile.phone_number ?? "",
            }}
          />
        </div>

        {/* ── Profile Details ── */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Profile Details</h2>
            <p className="text-sm text-slate-500">Demographics and address information</p>
          </div>
          <EditCustomerProfileForm
            defaultValues={{
              birthdate: profile.birthdate ? profile.birthdate.split("T")[0] : "",
              gender: profile.gender ?? "",
              ethnicity: profile.ethnicity ?? "",
              employment_status: profile.employment_status ?? "",
              street: profile.street ?? "",
              city: profile.city ?? "",
              town: profile.town ?? "",
              province: profile.province ?? "",
              postalCode: profile.postalCode ?? "",
            }}
            genders={genderList}
            ethnicities={ethnicityList}
            employmentStatuses={employmentList}
            provinces={provinceList}
          />
        </div>

        {/* ── Security ── */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Security</h2>
            <p className="text-sm text-slate-500">Change your password</p>
          </div>
          <p className="text-sm text-slate-600">
            To change your password, we&apos;ll sign you out and send a reset link to{" "}
            <span className="font-medium">{profile.email ?? user.email}</span>.
          </p>
          <PasswordResetButton email={profile.email ?? user.email ?? ""} />
        </div>

        {/* ── Sign Out ── */}
        <div className="bg-white rounded-xl border border-slate-200 p-6">
          <SignOutButton />
        </div>
      </div>
    </div>
  );
}

// Thin client wrapper so we can call signOut on click without making the whole page client
function PasswordResetButton({ email }: { email: string }) {
  return (
    <form
      action={async () => {
        "use server";
        const { createClient } = await import("@/lib/supabase/server");
        const { headers } = await import("next/headers");
        const supabase = await createClient();
        await supabase.auth.signOut();
        const headersList = await headers();
        const origin =
          headersList.get("origin") ??
          process.env.NEXT_PUBLIC_BASE_URL ??
          "http://localhost:3000";
        await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${origin}/auth/reset`,
        });
        redirect("/login?message=password_reset_sent");
      }}
    >
      <button
        type="submit"
        className="inline-flex items-center justify-center rounded-md text-sm font-medium border border-slate-200 bg-white hover:bg-slate-50 h-9 px-4 py-2 transition-colors"
      >
        Send password reset email
      </button>
    </form>
  );
}
