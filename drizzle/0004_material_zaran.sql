ALTER TABLE "service_forms" ALTER COLUMN "listing_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "service_forms" ADD COLUMN "section_id" uuid;--> statement-breakpoint
ALTER TABLE "service_forms" ADD CONSTRAINT "service_forms_section_id_business_sections_id_fk" FOREIGN KEY ("section_id") REFERENCES "public"."business_sections"("id") ON DELETE cascade ON UPDATE cascade;