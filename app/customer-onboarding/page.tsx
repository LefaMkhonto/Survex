import { Metadata } from "next";
import CustomerOnboardingForm from "@/components/forms/CustomerOnboardingForm";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { db } from "@/src/db";
import { genders, ethnicities, employment_statuses, provinces } from "@/src/db/schema";
import { asc } from "drizzle-orm";

export const metadata: Metadata = {
  title: "Complete Your Profile",
};

export default async function CustomerOnboardingPage() {
  const cookieStore = await cookies();
  const cookieHeader = cookieStore
    .getAll()
    .map((cookie) => `${cookie.name}=${cookie.value}`)
    .join("; ");

  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
  const response = await fetch(`${baseUrl}/api/customer-onboarding/status`, {
    headers: {
      Cookie: cookieHeader,
    },
    cache: "no-store",
  });

  if (response.status === 401) {
    redirect("/login");
  }

  if (!response.ok) {
    throw new Error("Failed to fetch customer onboarding status");
  }

  const { customerOnboarded } = await response.json();

  if (customerOnboarded) {
    redirect("/customer-dashboard");
  }

  const returnTo = cookieStore.get("survex_return_to")?.value || undefined;

  const [genderList, ethnicityList, employmentList, provinceList] = await Promise.all([
    db.select({ value: genders.value, label: genders.label }).from(genders).orderBy(asc(genders.display_order)),
    db.select({ value: ethnicities.value, label: ethnicities.label }).from(ethnicities).orderBy(asc(ethnicities.display_order)),
    db.select({ value: employment_statuses.value, label: employment_statuses.label }).from(employment_statuses).orderBy(asc(employment_statuses.display_order)),
    db.select({ value: provinces.value, label: provinces.label }).from(provinces).orderBy(asc(provinces.display_order)),
  ]);

  return (
    <div className="min-h-screen bg-white flex items-center justify-center p-4">
      <div className="w-full max-w-2xl">
        <div className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight mb-2">Complete Your Profile</h1>
          <p className="text-slate-500">
            Help us learn more about you to provide a better experience
          </p>
        </div>
        <CustomerOnboardingForm
          returnTo={returnTo}
          genders={genderList}
          ethnicities={ethnicityList}
          employmentStatuses={employmentList}
          provinces={provinceList}
        />
      </div>
    </div>
  );
}
