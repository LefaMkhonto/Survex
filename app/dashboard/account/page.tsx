import { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import { businesses, profiles } from "@/src/db/schema";
import { eq } from "drizzle-orm";
import PersonalInfoForm from "@/components/forms/PersonalInfoForm";
import EditBusinessForm from "@/components/forms/EditBusinessForm";
import { getSignedUrlForBucketFile, STORAGE_BUCKETS } from "@/src/lib/storage";
import SignOutButton from "@/components/dashboard/SignOutButton";

export const metadata: Metadata = { title: "Business Account" };

export default async function BusinessAccountPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const [profile, business] = await Promise.all([
    db.query.profiles.findFirst({
      where: eq(profiles.id, user.id),
      columns: {
        name: true,
        surname: true,
        phone_number: true,
        email: true,
      },
    }),
    db.query.businesses.findFirst({
      where: eq(businesses.profiles_id, user.id),
    }),
  ]);

  if (!profile) redirect("/login");
  if (!business) redirect("/onboarding");

  // Fetch signed URLs for existing images so they're visible in the form
  let currentLogoUrl = "";
  let currentHeaderUrl = "";

  if (business.logo_url) {
    try {
      currentLogoUrl = await getSignedUrlForBucketFile({
        bucket: STORAGE_BUCKETS.businessImages,
        filePathOrUrl: business.logo_url,
      });
    } catch {}
  }
  if (business.header_image) {
    try {
      currentHeaderUrl = await getSignedUrlForBucketFile({
        bucket: STORAGE_BUCKETS.businessImages,
        filePathOrUrl: business.header_image,
      });
    } catch {}
  }

  // Load categories for the checkbox list
  let categoriesByType: { product?: any[]; service?: any[] } = {};
  try {
    const baseUrl =
      process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
    const res = await fetch(`${baseUrl}/api/categories`, { cache: "no-store" });
    if (res.ok) categoriesByType = await res.json();
  } catch {}

  const businessDefaults = {
    name: business.name,
    categories: business.category,
    description: business.description ?? "",
    city: business.city ?? "",
    suburb: business.suburb ?? "",
    province: business.province ?? "",
    delivery: business.delivery ?? false,
    deliveryFee: business.delivery_fee?.toString() ?? "",
    conditional_delivery: business.conditional_delivery ?? false,
    delivery_price_threshold:
      business.delivery_price_threshold?.toString() ?? "",
    delivery_discount_percentage:
      business.delivery_discount_percentage?.toString() ?? "",
    logo_url: "",
    header_image: "",
  };

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          Business Account
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Manage your personal info and business settings
        </p>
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

      {/* ── Business Details ── */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Business Details
          </h2>
          <p className="text-sm text-slate-500">
            Info shown to customers on your business profile
          </p>
        </div>
        <EditBusinessForm
          defaultValues={businessDefaults}
          currentLogoUrl={currentLogoUrl || undefined}
          currentHeaderUrl={currentHeaderUrl || undefined}
          categoriesByType={categoriesByType}
        />
      </div>

      {/* ── Security ── */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Security</h2>
          <p className="text-sm text-slate-500">Change your password</p>
        </div>
        <p className="text-sm text-slate-600">
          To change your password, we&apos;ll sign you out and send a reset
          link to{" "}
          <span className="font-medium">{profile.email ?? user.email}</span>.
        </p>
        <PasswordResetButton email={profile.email ?? user.email ?? ""} />
      </div>

      {/* ── Sign Out ── */}
      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <SignOutButton />
      </div>
    </div>
  );
}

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
