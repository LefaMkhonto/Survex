"use server";

import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import {
  business_sections,
  listing,
  service_conversations,
  service_form_fields,
  service_form_responses,
  service_form_submissions,
  service_forms,
  service_messages,
} from "@/src/db/schema";
import { and, eq, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { submitServiceFormAndStartConversationSchema } from "@/validation/service-form";

export const submitServiceFormAndStartConversation = async (values: {
  listingId: string;
  sectionId?: string;
  formId: string;
  responses: Array<{
    fieldId?: string;
    fieldKey: string;
    value?: string;
    values?: string[];
  }>;
}): Promise<{
  success?: string;
  error?: string;
  submissionId?: string;
  conversationId?: string;
}> => {
  const validatedFields =
    submitServiceFormAndStartConversationSchema.safeParse(values);

  if (!validatedFields.success) {
    return { error: "Invalid submission payload" };
  }

  try {
    const supabase = await createClient();
    const { data: authData } = await supabase.auth.getUser();

    if (!authData?.user?.id) {
      return { error: "Unauthenticated" };
    }

    const listingRecord = await db.query.listing.findFirst({
      where: eq(listing.id, validatedFields.data.listingId),
    });

    if (!listingRecord?.id || !listingRecord.business_id) {
      return { error: "Service not found" };
    }

    const listingRecordId = listingRecord.id;
    const businessId = listingRecord.business_id;

    const resolvedSectionId =
      validatedFields.data.sectionId || listingRecord.business_section_id;

    const section = resolvedSectionId
      ? await db.query.business_sections.findFirst({
          where: and(
            eq(business_sections.id, resolvedSectionId),
            eq(business_sections.business_id, businessId),
          ),
        })
      : null;

    if (resolvedSectionId && !section) {
      return { error: "Service section not found" };
    }

    if (
      section &&
      listingRecord.business_section_id &&
      listingRecord.business_section_id !== section.id
    ) {
      return { error: "Listing does not belong to the selected section" };
    }

    const listingType = (listingRecord.type || "").toLowerCase();
    const sectionType = (section?.type || "").toLowerCase();

    if (listingType !== "service" && sectionType !== "service") {
      return {
        error: "Conversations can only be started for service listings",
      };
    }

    const form = await db.query.service_forms.findFirst({
      where: section
        ? and(
            eq(service_forms.id, validatedFields.data.formId),
            eq(service_forms.business_id, businessId),
            or(
              eq(service_forms.section_id, section.id),
              eq(service_forms.listing_id, listingRecordId),
            ),
          )
        : and(
            eq(service_forms.id, validatedFields.data.formId),
            eq(service_forms.business_id, businessId),
            eq(service_forms.listing_id, listingRecordId),
          ),
    });

    if (!form || !form.is_active) {
      return { error: "Form not found" };
    }

    const fields = await db.query.service_form_fields.findMany({
      where: eq(service_form_fields.form_id, form.id),
    });

    const responseMap = new Map(
      validatedFields.data.responses.map((response) => [
        response.fieldKey,
        response,
      ]),
    );

    for (const field of fields) {
      if (!field.required) {
        continue;
      }

      const response = responseMap.get(field.field_key);
      const hasStringValue = Boolean(response?.value?.trim());
      const hasMultiValue = Boolean(response?.values?.length);

      if (!hasStringValue && !hasMultiValue) {
        return { error: `Missing required field: ${field.label}` };
      }
    }

    const existingConversation = await db.query.service_conversations.findFirst(
      {
        where: and(
          eq(service_conversations.listing_id, listingRecordId),
          eq(service_conversations.customer_profile_id, authData.user.id),
        ),
      },
    );

    const { conversationId, submissionId } = await db.transaction(
      async (tx) => {
        let activeConversationId = existingConversation?.id || "";

        if (existingConversation) {
          await tx
            .update(service_conversations)
            .set({
              service_form_id: form.id,
              updated_at: new Date().toISOString(),
            })
            .where(eq(service_conversations.id, existingConversation.id));

          activeConversationId = existingConversation.id;
        } else {
          const createdConversation = await tx
            .insert(service_conversations)
            .values({
              listing_id: listingRecordId,
              business_id: businessId,
              customer_profile_id: authData.user.id,
              service_form_id: form.id,
              latest_message_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            })
            .returning({ id: service_conversations.id });

          activeConversationId = createdConversation[0].id;
        }

        const insertedSubmission = await tx
          .insert(service_form_submissions)
          .values({
            conversation_id: activeConversationId,
            form_id: form.id,
            submitted_by_profile_id: authData.user.id,
            form_snapshot: {
              form: {
                id: form.id,
                title: form.title,
                description: form.description,
              },
              fields: fields.map((field) => ({
                id: field.id,
                fieldKey: field.field_key,
                label: field.label,
                fieldType: field.field_type,
                options: field.options || [],
                required: field.required,
              })),
            },
          })
          .returning({ id: service_form_submissions.id });

        const activeSubmissionId = insertedSubmission[0].id;

        if (validatedFields.data.responses.length > 0) {
          await tx.insert(service_form_responses).values(
            validatedFields.data.responses.map((response) => ({
              submission_id: activeSubmissionId,
              field_id: response.fieldId,
              field_key: response.fieldKey,
              response_value: response.value || "",
              response_values: response.values || [],
            })),
          );
        }

        await tx.insert(service_messages).values({
          conversation_id: activeConversationId,
          sender_profile_id: authData.user.id,
          sender_role: "CUSTOMER",
          body: "Form submitted for this service inquiry.",
        });

        await tx
          .update(service_conversations)
          .set({
            service_form_id: form.id,
            latest_message_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .where(eq(service_conversations.id, activeConversationId));

        return {
          conversationId: activeConversationId,
          submissionId: activeSubmissionId,
        };
      },
    );

    revalidatePath("/dashboard/chats");
    revalidatePath("/customer-dashboard");
    revalidatePath("/dashboard/forms");

    return {
      success: "Form submitted and conversation started",
      submissionId,
      conversationId,
    };
  } catch (error) {
    console.error("submitServiceFormAndStartConversation error", error);
    return { error: "Failed to submit form" };
  }
};
