import {
  pgTable,
  text,
  varchar,
  integer,
  boolean,
  timestamp,
  uuid,
  numeric,
  primaryKey,
  unique,
} from "drizzle-orm/pg-core";

// ============================================================
// PROFILES TABLE (syncs with auth.users via trigger)
// ============================================================
export const profiles = pgTable("profiles", {
  id: uuid("id").primaryKey(),
  email: varchar("email", { length: 255 }).unique(),
  tradesafe_token: text("tradesafe_token").default(""),
  name: text("name").default(""),
  birthdate: timestamp("birthdate", {
    withTimezone: true,
    mode: "string",
  }).defaultNow(),
  ethnicity: text("ethnicity").default(""),
  gender: text("gender").default(""),
  employment_status: text("employment_status").default(""),
  street: text("street").default(""),
  city: text("city").default(""),
  town: text("town").default(""),
  province: text("province").default(""),
  postalCode: text("postal_code").default(""),
  first_time: boolean("first_time").notNull().default(false),
  surname: text("surname").default(""),
  classes: boolean("classes").default(false),
  business_owner: boolean("business_owner").default(false),
  business_onboarded: boolean("business_onboarded").default(false),
  phone_number: text("phone_number").default(""),
  customer_onboarded: boolean("customer_onboarded").default(false),
  created_at: timestamp("created_at", {
    withTimezone: true,
    mode: "string",
  }).defaultNow(),
  updated_at: timestamp("updated_at", {
    withTimezone: true,
    mode: "string",
  }).defaultNow(),
});

export const businesses = pgTable("businesses", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  category: text("category").array().notNull(),
  description: text("description").default(""),
  header_image: text("header_image").default(""),
  website: text("website").default(""),
  logo_url: text("logo_url").default(""),
  delivery: boolean("delivery").default(false),
  delivery_fee: numeric("delivery_fee", { precision: 10, scale: 2 }),
  conditional_delivery: boolean("conditional_delivery").default(false), // if true, delivery is only available for orders above a certain price threshold
  delivery_price_threshold: numeric("delivery_price_threshold", {
    precision: 10,
    scale: 2,
  }), // the price threshold above which delivery is available if conditional_delivery is true
  delivery_discount_percentage: numeric("delivery_discount_percentage", {
    precision: 5,
    scale: 2,
  }), // percentage discount on delivery for orders above threshold
  profiles_id: uuid("profiles_id").references(() => profiles.id, {
    onDelete: "cascade",
    onUpdate: "cascade",
  }),
  created_at: timestamp("created_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(),
  updated_at: timestamp("updated_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(),
});

export const business_sections = pgTable("business_sections", {
  id: uuid("id").defaultRandom().primaryKey(),
  business_id: uuid("business_id").references(() => businesses.id, {
    onDelete: "cascade",
    onUpdate: "cascade",
  }),
  name: text("name").notNull(),
  description: text("description").default(""),
  type: text("type").notNull(),
  subcategory: text("subcategory").default(""),
  display_order: integer("display_order").default(0).notNull(),
  created_at: timestamp("created_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(),
  updated_at: timestamp("updated_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(),
});

export const listing = pgTable("listing", {
  id: uuid("id").defaultRandom().primaryKey(),
  title: text("title").notNull(),
  type: text("type").notNull(),
  description: text("description").default(""),
  price: numeric("price", { precision: 10, scale: 2 }).notNull(), // If product then this is compulsory to add price, if service then this is optional and can be used as a starting price
  image_url: text("image_url").default(""),
  business_section_id: uuid("business_section_id").references(
    () => business_sections.id,
    {
      onDelete: "cascade",
      onUpdate: "cascade",
    },
  ),
  business_id: uuid("business_id").references(() => businesses.id, {
    onDelete: "cascade",
    onUpdate: "cascade",
  }),
  display_order: integer("display_order").default(0).notNull(),
  availability: boolean("availability").default(true).notNull(),
  preparation_time: text("preparation_time").default(""),
});

export const orders = pgTable("orders", {
  id: uuid("id").defaultRandom().primaryKey(),
  tradesafe_transaction_token: text("tradesafe_transaction_token").default(""), // only used for service transactions, as product transactions will be handled in the orders table
  deliveryLink: text("delivery_link").default(""), // only used if the order requires delivery (e.g. physical books)
  listing_ids: text("listing_ids").array(),
  street: text("street").default(""),
  city: text("city").default(""),
  town: text("town").default(""),
  province: text("province").default(""),
  postalCode: text("postal_code").default(""),
  profile_id: uuid("profile_id").references(() => profiles.id, {
    onDelete: "cascade",
    onUpdate: "cascade",
  }),
  business_id: uuid("business_id").references(() => businesses.id, {
    onDelete: "cascade",
    onUpdate: "cascade",
  }),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(),
});

export const service_transactions = pgTable("service_transactions", {
  id: uuid("id").defaultRandom().primaryKey(),
  description: text("description").default(""),
  price: numeric("price", { precision: 10, scale: 2 }).notNull(),
  tradesafe_transaction_token: text("tradesafe_transaction_token").default(""), // only used for service transactions, as product transactions will be handled in the orders table
  listing_id: uuid("listing_id").references(() => listing.id, {
    onDelete: "cascade",
    onUpdate: "cascade",
  }),
  profile_id: uuid("profile_id").references(() => profiles.id, {
    onDelete: "cascade",
    onUpdate: "cascade",
  }),
  business_id: uuid("business_id").references(() => businesses.id, {
    onDelete: "cascade",
    onUpdate: "cascade",
  }),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(),
});

export const product_cart = pgTable("product_cart", {
  id: uuid("id").defaultRandom().primaryKey(),
  listing_id: uuid("listing_id").references(() => listing.id, {
    onDelete: "cascade",
    onUpdate: "cascade",
  }),
  business_id: uuid("business_id").references(() => businesses.id, {
    onDelete: "cascade",
    onUpdate: "cascade",
  }),
  profile_id: uuid("profile_id").references(() => profiles.id, {
    onDelete: "cascade",
    onUpdate: "cascade",
  }),
  street: text("street"),
  city: text("city"),
  town: text("town"),
  province: text("province"),
  postalCode: text("postal_code"),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(),
});

// ============================================================
// CATEGORIES TABLE
// ============================================================
export const categories = pgTable("categories", {
  id: uuid("id").defaultRandom().primaryKey().notNull(),
  value: text("value").default("").notNull().unique(),
  created_at: timestamp("created_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(),
  label: text("label").default("").notNull().unique(),
  type: text("type").default("").notNull(), // e.g. "service" or "product"
});

// ============================================================
// SUBCATEGORY TABLE
// ============================================================
export const subcategories = pgTable("subcategories", {
  id: uuid("id").defaultRandom().primaryKey().notNull(),
  value: text("value").default("").notNull().unique(),
  created_at: timestamp("created_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(),
  label: text("label").default("").notNull().unique(),
  category_id: uuid("category_id").references(() => categories.id, {
    onDelete: "cascade",
    onUpdate: "cascade",
  }),
});

// ============================================================
// BANKS TABLE
// ============================================================
export const banks = pgTable("banks", {
  id: uuid("id").defaultRandom().primaryKey().notNull(),
  value: text("value").default("").notNull(),
  created_at: timestamp("created_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(),
  label: text("label").default("").notNull(),
});

// ============================================================
// GENDERS TABLE (lookup)
// ============================================================
export const genders = pgTable("genders", {
  id: uuid("id").defaultRandom().primaryKey().notNull(),
  value: text("value").notNull().unique(),
  label: text("label").notNull(),
  display_order: integer("display_order").default(0).notNull(),
});

// ============================================================
// ETHNICITIES TABLE (lookup)
// ============================================================
export const ethnicities = pgTable("ethnicities", {
  id: uuid("id").defaultRandom().primaryKey().notNull(),
  value: text("value").notNull().unique(),
  label: text("label").notNull(),
  display_order: integer("display_order").default(0).notNull(),
});

// ============================================================
// EMPLOYMENT STATUSES TABLE (lookup)
// ============================================================
export const employment_statuses = pgTable("employment_statuses", {
  id: uuid("id").defaultRandom().primaryKey().notNull(),
  value: text("value").notNull().unique(),
  label: text("label").notNull(),
  display_order: integer("display_order").default(0).notNull(),
});

// ============================================================
// PROVINCES TABLE (lookup)
// ============================================================
export const provinces = pgTable("provinces", {
  id: uuid("id").defaultRandom().primaryKey().notNull(),
  value: text("value").notNull().unique(),
  label: text("label").notNull(),
  display_order: integer("display_order").default(0).notNull(),
});
