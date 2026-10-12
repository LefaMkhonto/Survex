import ServiceFormBuilderSection from "@/components/dashboard/forms/ServiceFormBuilderSection";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import { businesses } from "@/src/db/schema";
import { getStoreReadiness } from "@/src/lib/store-visibility";

type DashboardFormRow = {
  id: string;
  title: string;
  sectionName: string;
  is_active: boolean;
};

type DashboardFormField = {
  id: string;
  fieldKey: string;
  label: string;
  fieldType:
    | "text"
    | "textarea"
    | "select"
    | "multiselect"
    | "checkbox"
    | "number"
    | "date";
  placeholder: string;
  options: string[];
  required: boolean;
  displayOrder: number;
};

type DashboardFormsResponse = {
  serviceSections: Array<{ id: string; title: string }>;
  forms: Array<{
    id: string;
    sectionId: string;
    title: string;
    description: string;
    isActive: boolean;
    updatedAt: string;
    fields: DashboardFormField[];
  }>;
  rows: DashboardFormRow[];
};

export default async function DashboardFormsPage() {
  const cookieStore = await cookies();
  const cookieHeader = cookieStore
    .getAll()
    .map((cookie) => `${cookie.name}=${cookie.value}`)
    .join("; ");

  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
  const response = await fetch(`${baseUrl}/api/dashboard/forms`, {
    headers: {
      Cookie: cookieHeader,
    },
    cache: "no-store",
  });

  if (response.status === 401) {
    return <div className="text-sm text-red-600">You must be logged in.</div>;
  }

  if (response.status === 404) {
    return (
      <div className="text-sm text-red-600">Business profile not found.</div>
    );
  }

  if (!response.ok) {
    throw new Error("Failed to fetch dashboard forms data");
  }

  const { serviceSections, forms, rows } =
    (await response.json()) as DashboardFormsResponse;

  let missing: { id: string; title: string }[] = [];
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const business = user
      ? await db.query.businesses.findFirst({
          where: eq(businesses.profiles_id, user.id),
          columns: { id: true },
        })
      : null;
    if (business) {
      missing = (await getStoreReadiness(business.id)).servicesMissingForm;
    }
  } catch {
    missing = [];
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight mb-2">Service Forms</h1>
        <p className="text-sm text-slate-500">
          Customers can only book a service once it has a request form.
          Services without one stay hidden.
        </p>
      </div>

      {missing.length > 0 ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
          <p className="text-sm font-semibold text-amber-900">
            {missing.length === 1
              ? "1 service is hidden from customers"
              : `${missing.length} services are hidden from customers`}
          </p>
          <p className="text-xs text-amber-800 mt-0.5 mb-2">
            Create a form for the section these are in, and they&apos;ll show up.
          </p>
          <ul className="list-disc pl-5 text-sm text-amber-900 space-y-0.5">
            {missing.map((s) => (
              <li key={s.id}>{s.title}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <ServiceFormBuilderSection
        serviceSections={serviceSections}
        forms={forms}
      />

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b">
            <tr>
              <th className="text-left px-4 py-3">Form</th>
              <th className="text-left px-4 py-3">Section</th>
              <th className="text-left px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td className="px-4 py-6 text-slate-500" colSpan={3}>
                  No forms created yet.
                </td>
              </tr>
            ) : (
              rows.map((row: DashboardFormRow) => (
                <tr key={row.id} className="border-b last:border-0">
                  <td className="px-4 py-3 font-medium">{row.title}</td>
                  <td className="px-4 py-3">{row.sectionName}</td>
                  <td className="px-4 py-3">
                    {row.is_active ? "Active" : "Inactive"}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
