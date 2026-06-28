"use server";

import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import {
  businesses,
  listing,
  service_conversations,
  service_form_fields,
  service_form_responses,
  service_form_submissions,
  service_forms,
  service_messages,
} from "@/src/db/schema";
import { and, eq } from "drizzle-orm";
import { submitServiceFormSchema } from "@/validation/service-form";
import { revalidatePath } from "next/cache";

export const submitServiceForm = async (values: {
  conversationId: string;
  formId: string;
  responses: Array<{
    fieldId?: string;
    fieldKey: string;
    value?: string;
    values?: string[];
  }>;
}): Promise<{ success?: string; error?: string; submissionId?: string }> => {
  const validatedFields = submitServiceFormSchema.safeParse(values);

  if (!validatedFields.success) {
    return { error: "Invalid submission payload" };
  }

  try {
    const supabase = await createClient();
    const { data: authData } = await supabase.auth.getUser();

    if (!authData?.user?.id) {
      return { error: "Unauthenticated" };
    }

    const conversation = await db.query.service_conversations.findFirst({
      where: eq(service_conversations.id, validatedFields.data.conversationId),
    });

    if (!conversation) {
      return { error: "Conversation not found" };
    }

    if (conversation.customer_profile_id !== authData.user.id) {
      return { error: "Only the customer can submit this form" };
    }

    const form = await db.query.service_forms.findFirst({
      where: and(
        eq(service_forms.id, validatedFields.data.formId),
        eq(service_forms.business_id, conversation.business_id),
      ),
    });

    if (!form) {
      return { error: "Form not found" };
    }

    const listingRecord = await db.query.listing.findFirst({
      where: eq(listing.id, conversation.listing_id),
    });

    if (
      form.section_id &&
      listingRecord?.business_section_id &&
      form.section_id !== listingRecord.business_section_id
    ) {
      return { error: "Form does not match this service section" };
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

    const submissionId = await db.transaction(async (tx) => {
      const inserted = await tx
        .insert(service_form_submissions)
        .values({
          conversation_id: conversation.id,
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

      const submission = inserted[0];

      if (validatedFields.data.responses.length > 0) {
        await tx.insert(service_form_responses).values(
          validatedFields.data.responses.map((response) => ({
            submission_id: submission.id,
            field_id: response.fieldId,
            field_key: response.fieldKey,
            response_value: response.value || "",
            response_values: response.values || [],
          })),
        );
      }

      await tx.insert(service_messages).values({
        conversation_id: conversation.id,
        sender_profile_id: authData.user.id,
        sender_role: "CUSTOMER",
        body: "Form submitted for this service inquiry.",
      });

      await tx
        .update(service_conversations)
        .set({
          latest_message_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .where(eq(service_conversations.id, conversation.id));

      return submission.id;
    });

    revalidatePath("/dashboard/chats");
    revalidatePath("/customer-dashboard");

    return { success: "Form submitted", submissionId };
  } catch (error) {
    console.error("submitServiceForm error", error);
    return { error: "Failed to submit form" };
  }
};
