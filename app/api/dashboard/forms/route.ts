import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { db } from "@/src/db";
import {
  businesses,
  business_sections,
  listing,
  service_form_fields,
  service_forms,
} from "@/src/db/schema";
import { desc, eq } from "drizzle-orm";

export async function GET() {
  try {
    const cookieStore = await cookies();
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return cookieStore.getAll();
          },
          setAll() {},
        },
      },
    );

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const business = await db.query.businesses.findFirst({
      where: eq(businesses.profiles_id, user.id),
    });

    if (!business) {
      return NextResponse.json(
        { error: "Business profile not found" },
        { status: 404 },
      );
    }

    const forms = await db.query.service_forms.findMany({
      where: eq(service_forms.business_id, business.id),
      orderBy: [desc(service_forms.updated_at)],
    });

    const sections = await db.query.business_sections.findMany({
      where: eq(business_sections.business_id, business.id),
    });

    const serviceSections = sections.filter(
      (section) => (section.type || "").toLowerCase() === "service",
    );

    const formFieldsByFormId = new Map<
      string,
      (typeof service_form_fields.$inferSelect)[]
    >();

    await Promise.all(
      forms.map(async (form) => {
        const fields = await db.query.service_form_fields.findMany({
          where: eq(service_form_fields.form_id, form.id),
        });

        formFieldsByFormId.set(form.id, fields);
      }),
    );

    const rows = await Promise.all(
      forms.map(async (form) => {
        const sectionRecord = form.section_id
          ? await db.query.business_sections.findFirst({
              where: eq(business_sections.id, form.section_id),
            })
          : null;

        const fallbackSection =
          !sectionRecord && form.listing_id
            ? await db.query.listing.findFirst({
                where: eq(listing.id, form.listing_id),
              })
            : null;

        const resolvedSectionName =
          sectionRecord?.name ||
          (fallbackSection?.business_section_id
            ? sections.find(
                (item) => item.id === fallbackSection.business_section_id,
              )?.name
            : null) ||
          "Unknown section";

        const resolvedSectionId =
          form.section_id || fallbackSection?.business_section_id || "";

        return {
          ...form,
          sectionName: resolvedSectionName,
          resolvedSectionId,
          fields: (formFieldsByFormId.get(form.id) || []).map((field) => ({
            id: field.id,
            fieldKey: field.field_key,
            label: field.label,
            fieldType: (field.field_type === "toggle"
              ? "checkbox"
              : field.field_type) as
              | "text"
              | "textarea"
              | "select"
              | "multiselect"
              | "checkbox"
              | "number"
              | "date",
            placeholder: field.placeholder || "",
            options: field.options || [],
            required: field.required,
            displayOrder: field.display_order,
          })),
        };
      }),
    );

    return NextResponse.json({
      serviceSections: serviceSections.map((item) => ({
        id: item.id,
        title: item.name,
      })),
      forms: rows.map((row) => ({
        id: row.id,
        sectionId: row.resolvedSectionId,
        title: row.title,
        description: row.description || "",
        isActive: row.is_active,
        updatedAt: row.updated_at || "",
        fields: row.fields,
      })),
      rows,
    });
  } catch (error) {
    console.error("Error fetching dashboard forms data:", error);
    return NextResponse.json(
      { error: "Failed to fetch dashboard forms data" },
      { status: 500 },
    );
  }
}
