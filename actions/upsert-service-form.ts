"use server";

import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import {
  businesses,
  business_sections,
  listing,
  service_conversations,
  service_form_fields,
  service_forms,
} from "@/src/db/schema";
import { and, eq } from "drizzle-orm";
import { upsertServiceFormSchema } from "@/validation/service-form";
import { revalidatePath } from "next/cache";

export const upsertServiceForm = async (values: {
  sectionId: string;
  title: string;
  description?: string;
  fields: Array<{
    id?: string;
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
    placeholder?: string;
    options?: string[];
    required?: boolean;
    displayOrder?: number;
  }>;
}): Promise<{ success?: string; error?: string; formId?: string }> => {
  const validatedFields = upsertServiceFormSchema.safeParse(values);

  if (!validatedFields.success) {
    return { error: "Invalid form payload" };
  }

  try {
    const supabase = await createClient();
    const { data: authData } = await supabase.auth.getUser();

    if (!authData?.user?.id) {
      return { error: "Unauthenticated" };
    }

    const userBusiness = await db.query.businesses.findFirst({
      where: eq(businesses.profiles_id, authData.user.id),
    });

    if (!userBusiness) {
      return { error: "Business not found" };
    }

    const section = await db.query.business_sections.findFirst({
      where: and(
        eq(business_sections.id, validatedFields.data.sectionId),
        eq(business_sections.business_id, userBusiness.id),
      ),
    });

    if (!section) {
      return { error: "Service section not found" };
    }

    if ((section.type || "").toLowerCase() !== "service") {
      return { error: "Custom forms can only be attached to service sections" };
    }

    const representativeListing = await db.query.listing.findFirst({
      where: and(
        eq(listing.business_id, userBusiness.id),
        eq(listing.business_section_id, section.id),
      ),
    });

    const existingForm = await db.query.service_forms.findFirst({
      where: and(
        eq(service_forms.business_id, userBusiness.id),
        eq(service_forms.section_id, section.id),
      ),
    });

    const formId = await db.transaction(async (tx) => {
      let activeFormId = existingForm?.id || "";

      if (existingForm) {
        await tx
          .update(service_forms)
          .set({
            title: validatedFields.data.title,
            description: validatedFields.data.description || "",
            section_id: section.id,
            listing_id: representativeListing?.id || null,
            updated_at: new Date().toISOString(),
          })
          .where(eq(service_forms.id, existingForm.id));

        await tx
          .delete(service_form_fields)
          .where(eq(service_form_fields.form_id, existingForm.id));

        activeFormId = existingForm.id;
      } else {
        const createdForm = await tx
          .insert(service_forms)
          .values({
            listing_id: representativeListing?.id || null,
            section_id: section.id,
            business_id: userBusiness.id,
            title: validatedFields.data.title,
            description: validatedFields.data.description || "",
            is_active: true,
            updated_at: new Date().toISOString(),
          })
          .returning({ id: service_forms.id });

        activeFormId = createdForm[0].id;
      }

      await tx.insert(service_form_fields).values(
        validatedFields.data.fields.map((field, index) => ({
          form_id: activeFormId,
          field_key: field.fieldKey,
          label: field.label,
          field_type: field.fieldType,
          placeholder: field.placeholder || "",
          options: field.options || [],
          required: field.required ?? false,
          display_order: field.displayOrder ?? index,
        })),
      );

      if (representativeListing?.id) {
        await tx
          .update(service_conversations)
          .set({
            service_form_id: activeFormId,
            updated_at: new Date().toISOString(),
          })
          .where(
            and(
              eq(service_conversations.listing_id, representativeListing.id),
              eq(service_conversations.business_id, userBusiness.id),
            ),
          );
      }

      return activeFormId;
    });

    revalidatePath("/dashboard/forms");
    revalidatePath("/dashboard/chats");

    return { success: "Form saved", formId };
  } catch (error) {
    console.error("upsertServiceForm error", error);
    return { error: "Failed to save service form" };
  }
};
