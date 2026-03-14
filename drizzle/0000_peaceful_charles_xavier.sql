CREATE TABLE "banks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"value" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"label" text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "business_sections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"business_id" uuid,
	"name" text NOT NULL,
	"description" text DEFAULT '',
	"type" text NOT NULL,
	"subcategory" text DEFAULT '',
	"display_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "businesses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"category" text[] NOT NULL,
	"description" text DEFAULT '',
	"header_image" text DEFAULT '',
	"website" text DEFAULT '',
	"logo_url" text DEFAULT '',
	"delivery" boolean DEFAULT false,
	"delivery_fee" numeric(10, 2),
	"conditional_delivery" boolean DEFAULT false,
	"delivery_price_threshold" numeric(10, 2),
	"delivery_discount_percentage" numeric(5, 2),
	"profiles_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"value" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"label" text DEFAULT '' NOT NULL,
	"type" text DEFAULT '' NOT NULL,
	CONSTRAINT "categories_value_unique" UNIQUE("value"),
	CONSTRAINT "categories_label_unique" UNIQUE("label")
);
--> statement-breakpoint
CREATE TABLE "listing" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"type" text NOT NULL,
	"description" text DEFAULT '',
	"price" numeric(10, 2) NOT NULL,
	"image_url" text DEFAULT '',
	"business_section_id" uuid,
	"business_id" uuid,
	"display_order" integer DEFAULT 0 NOT NULL,
	"availability" boolean DEFAULT true NOT NULL,
	"preparation_time" text DEFAULT ''
);
--> statement-breakpoint
CREATE TABLE "orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tradesafe_transaction_token" text DEFAULT '',
	"delivery_link" text DEFAULT '',
	"listing_ids" text[],
	"street" text DEFAULT '',
	"city" text DEFAULT '',
	"town" text DEFAULT '',
	"province" text DEFAULT '',
	"postal_code" text DEFAULT '',
	"profile_id" uuid,
	"business_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "product_cart" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"listing_id" uuid,
	"business_id" uuid,
	"profile_id" uuid,
	"street" text,
	"city" text,
	"town" text,
	"province" text,
	"postal_code" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "profiles" (
	"id" uuid PRIMARY KEY NOT NULL,
	"email" varchar(255),
	"tradesafe_token" text DEFAULT '',
	"name" text DEFAULT '',
	"birthdate" timestamp with time zone DEFAULT now(),
	"ethnicity" text DEFAULT '',
	"gender" text DEFAULT '',
	"employment_status" text DEFAULT '',
	"street" text DEFAULT '',
	"city" text DEFAULT '',
	"town" text DEFAULT '',
	"province" text DEFAULT '',
	"postal_code" text DEFAULT '',
	"first_time" boolean DEFAULT false NOT NULL,
	"surname" text DEFAULT '',
	"classes" boolean DEFAULT false,
	"business_owner" boolean DEFAULT false,
	"business_onboarded" boolean DEFAULT false,
	"phone_number" text DEFAULT '',
	"customer_onboarded" boolean DEFAULT false,
	"created_at" timestamp with time zone DEFAULT now(),
	"updated_at" timestamp with time zone DEFAULT now(),
	CONSTRAINT "profiles_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "service_transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"description" text DEFAULT '',
	"price" numeric(10, 2) NOT NULL,
	"tradesafe_transaction_token" text DEFAULT '',
	"listing_id" uuid,
	"profile_id" uuid,
	"business_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "subcategories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"value" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"label" text DEFAULT '' NOT NULL,
	"category_id" uuid,
	CONSTRAINT "subcategories_value_unique" UNIQUE("value"),
	CONSTRAINT "subcategories_label_unique" UNIQUE("label")
);
--> statement-breakpoint
ALTER TABLE "business_sections" ADD CONSTRAINT "business_sections_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "businesses" ADD CONSTRAINT "businesses_profiles_id_profiles_id_fk" FOREIGN KEY ("profiles_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "listing" ADD CONSTRAINT "listing_business_section_id_business_sections_id_fk" FOREIGN KEY ("business_section_id") REFERENCES "public"."business_sections"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "listing" ADD CONSTRAINT "listing_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_profile_id_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "product_cart" ADD CONSTRAINT "product_cart_listing_id_listing_id_fk" FOREIGN KEY ("listing_id") REFERENCES "public"."listing"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "product_cart" ADD CONSTRAINT "product_cart_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "product_cart" ADD CONSTRAINT "product_cart_profile_id_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "service_transactions" ADD CONSTRAINT "service_transactions_listing_id_listing_id_fk" FOREIGN KEY ("listing_id") REFERENCES "public"."listing"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "service_transactions" ADD CONSTRAINT "service_transactions_profile_id_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "service_transactions" ADD CONSTRAINT "service_transactions_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "subcategories" ADD CONSTRAINT "subcategories_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE cascade ON UPDATE cascade;