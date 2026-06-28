import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { db } from "@/src/db";
import {
  businesses,
  listing,
  service_conversations,
  service_form_fields,
  service_forms,
} from "@/src/db/schema";
import { and, asc, eq } from "drizzle-orm";
import { upsertServiceForm } from "@/actions/upsert-service-form";

async function getCurrentUserId() {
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

  return user?.id || null;
}

export async function GET(request: NextRequest) {
  try {
    const userId = await getCurrentUserId();

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const listingId = request.nextUrl.searchParams.get("listingId");
    const sectionId = request.nextUrl.searchParams.get("sectionId");
    const conversationId = request.nextUrl.searchParams.get("conversationId");

    let form = null;

    if (conversationId) {
      const conversation = await db.query.service_conversations.findFirst({
        where: eq(service_conversations.id, conversationId),
      });

      if (!conversation) {
        return NextResponse.json(
          { error: "Conversation not found" },
          { status: 404 },
        );
      }

      const business = await db.query.businesses.findFirst({
        where: eq(businesses.id, conversation.business_id),
      });

      const isAllowed =
        conversation.customer_profile_id === userId ||
        business?.profiles_id === userId;

      if (!isAllowed) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }

      if (conversation.service_form_id) {
        form = await db.query.service_forms.findFirst({
          where: eq(service_forms.id, conversation.service_form_id),
        });
      }

      if (!form) {
        const listingRecord = await db.query.listing.findFirst({
          where: eq(listing.id, conversation.listing_id),
        });

        if (listingRecord?.business_section_id) {
          form = await db.query.service_forms.findFirst({
            where: and(
              eq(service_forms.business_id, conversation.business_id),
              eq(service_forms.section_id, listingRecord.business_section_id),
            ),
          });
        }

        if (!form) {
          form = await db.query.service_forms.findFirst({
            where: eq(service_forms.listing_id, conversation.listing_id),
          });
        }
      }
    } else if (sectionId) {
      form = await db.query.service_forms.findFirst({
        where: eq(service_forms.section_id, sectionId),
      });
    } else if (listingId) {
      const listingRecord = await db.query.listing.findFirst({
        where: eq(listing.id, listingId),
      });

      if (listingRecord?.business_section_id && listingRecord.business_id) {
        form = await db.query.service_forms.findFirst({
          where: and(
            eq(service_forms.business_id, listingRecord.business_id),
            eq(service_forms.section_id, listingRecord.business_section_id),
          ),
        });
      }

      if (!form) {
        form = await db.query.service_forms.findFirst({
          where: eq(service_forms.listing_id, listingId),
        });
      }
    } else {
      return NextResponse.json(
        { error: "sectionId, listingId, or conversationId is required" },
        { status: 400 },
      );
    }

    if (!form) {
      return NextResponse.json({ form: null, fields: [] });
    }

    const fields = await db.query.service_form_fields.findMany({
      where: eq(service_form_fields.form_id, form.id),
      orderBy: [asc(service_form_fields.display_order)],
    });

    const normalizedFields = fields.map((field) => ({
      ...field,
      field_type: field.field_type === "toggle" ? "checkbox" : field.field_type,
    }));

    return NextResponse.json({ form, fields: normalizedFields });
  } catch (error) {
    console.error("GET /api/service/forms error", error);
    return NextResponse.json(
      { error: "Failed to fetch form" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const result = await upsertServiceForm(body);

    if (result.error) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("POST /api/service/forms error", error);
    return NextResponse.json({ error: "Failed to save form" }, { status: 500 });
  }
}
