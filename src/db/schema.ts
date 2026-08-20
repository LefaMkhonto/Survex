import {
  pgTable,
  text,
  varchar,
  integer,
  boolean,
  timestamp,
  uuid,
  numeric,
  real,
  jsonb,
  primaryKey,
  unique,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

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
}, (table) => ({
  // One account per phone number. Partial index so the many rows that default
  // to "" (e.g. OAuth users who haven't completed their profile yet) and any
  // NULLs don't collide.
  phoneNumberUnique: uniqueIndex("profiles_phone_number_unique")
    .on(table.phone_number)
    .where(sql`${table.phone_number} <> ''`),
}));

export const businesses = pgTable("businesses", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  category: text("category").array().notNull(),
  description: text("description").default(""),
  header_image: text("header_image").default(""),
  website: text("website").default(""),
  logo_url: text("logo_url").default(""),
  city: text("city").default(""),
  suburb: text("suburb").default(""),
  province: text("province").default(""),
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
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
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
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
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
  images: text("images").array().notNull().default([]),
  pricing_type: text("pricing_type").notNull().default("from"),
  rate_amount: numeric("rate_amount", { precision: 10, scale: 2 }),
  rate_unit: text("rate_unit").default(""),
  price_from: numeric("price_from", { precision: 10, scale: 2 }),
  base_price: numeric("base_price", { precision: 10, scale: 2 })
    .notNull()
    .default("0.00"),
  customisation_groups: jsonb("customisation_groups").notNull().default([]),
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
  tradesafe_transaction_id: text("tradesafe_transaction_id").default(""), // TradeSafe transaction ID for product orders
  tradesafe_allocation_id: text("tradesafe_allocation_id").default(""), // TradeSafe allocation ID for single-allocation product orders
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
  status: text("status").notNull().default("pending"), // 'pending', 'in_transit', 'delivered', 'completed', 'cancelled', 'disputed'
  total_amount: numeric("total_amount", { precision: 10, scale: 2 }), // total order value for analytics
  completed_at: timestamp("completed_at", {
    withTimezone: true,
    mode: "string",
  }),
  // Delivery tracking — populated when seller dispatches the order
  tracking_number: text("tracking_number").default(""),
  courier_name: text("courier_name").default(""),
  tracking_link: text("tracking_link").default(""),
  delivery_notes: text("delivery_notes").default(""),
  estimated_delivery_date: timestamp("estimated_delivery_date", {
    withTimezone: true,
    mode: "string",
  }),
  in_transit_at: timestamp("in_transit_at", {
    withTimezone: true,
    mode: "string",
  }),
  updated_at: timestamp("updated_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(),
});

// ============================================================
// ORDER ITEMS (snapshot of cart at checkout)
// ============================================================
export const order_items = pgTable(
  "order_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    order_id: uuid("order_id")
      .notNull()
      .references(() => orders.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),
    listing_id: uuid("listing_id").references(() => listing.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }),
    quantity: integer("quantity").notNull().default(1),
    unit_price: numeric("unit_price", { precision: 10, scale: 2 }).notNull(),
    line_total: numeric("line_total", { precision: 12, scale: 2 }).notNull(),
    selected_customisations: jsonb("selected_customisations")
      .notNull()
      .default([]),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    orderIdx: index("order_items_order_idx").on(table.order_id),
    listingIdx: index("order_items_listing_idx").on(table.listing_id),
  }),
);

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
  status: text("status").notNull().default("pending"), // 'pending', 'in_progress', 'completed', 'cancelled'
  completed_at: timestamp("completed_at", {
    withTimezone: true,
    mode: "string",
  }), // when service transaction marked complete
  updated_at: timestamp("updated_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(),
});

export const escrow_transactions = pgTable(
  "escrow_transactions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    transaction_kind: text("transaction_kind").notNull().default("product"),
    buyer_id: uuid("buyer_id")
      .notNull()
      .references(() => profiles.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),
    seller_id: uuid("seller_id")
      .notNull()
      .references(() => profiles.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),
    business_id: uuid("business_id").references(() => businesses.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }),
    order_id: uuid("order_id").references(() => orders.id, {
      onDelete: "set null",
      onUpdate: "cascade",
    }),
    quote_id: uuid("quote_id").references(() => quotes.id, {
      onDelete: "set null",
      onUpdate: "cascade",
    }),
    milestone_id: uuid("milestone_id").references(() => service_milestones.id, {
      onDelete: "set null",
      onUpdate: "cascade",
    }),
    tradesafe_transaction_id: text("tradesafe_transaction_id").notNull(),
    tradesafe_allocation_id: text("tradesafe_allocation_id").notNull(),
    status: text("status").notNull().default("INITIATED"),
    dispute_count: integer("dispute_count").notNull().default(0),
    dispute_attempt_number: integer("dispute_attempt_number")
      .notNull()
      .default(0),
    last_action_at: timestamp("last_action_at", {
      withTimezone: true,
      mode: "string",
    })
      .defaultNow()
      .notNull(),
    delivery_confirmed_at: timestamp("delivery_confirmed_at", {
      withTimezone: true,
      mode: "string",
    }),
    cancellation_requested_at: timestamp("cancellation_requested_at", {
      withTimezone: true,
      mode: "string",
    }),
    completed_at: timestamp("completed_at", {
      withTimezone: true,
      mode: "string",
    }),
    cancelled_at: timestamp("cancelled_at", {
      withTimezone: true,
      mode: "string",
    }),
    arbitration_at: timestamp("arbitration_at", {
      withTimezone: true,
      mode: "string",
    }),
    created_at: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updated_at: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    tradesafe_fixed_fee: numeric("tradesafe_fixed_fee", {
      precision: 10,
      scale: 2,
    }).default("5.00"),
    payment_processing_fee: numeric("payment_processing_fee", {
      precision: 10,
      scale: 2,
    }).default("0.00"),
    vat_on_fees: numeric("vat_on_fees", {
      precision: 10,
      scale: 2,
    }).default("0.00"),
    platform_fee: numeric("platform_fee", {
      precision: 10,
      scale: 2,
    }).default("0.00"),
    total_payable: numeric("total_payable", {
      precision: 12,
      scale: 2,
    }).default("0.00"),
    milestone_amount: numeric("milestone_amount", {
      precision: 12,
      scale: 2,
    }).default("0.00"),
  },
  (table) => ({
    allocationUnique: unique("escrow_transactions_allocation_unique").on(
      table.tradesafe_allocation_id,
    ),
    transactionUnique: unique("escrow_transactions_transaction_unique").on(
      table.tradesafe_transaction_id,
    ),
    statusIdx: index("escrow_transactions_status_idx").on(table.status),
    buyerIdx: index("escrow_transactions_buyer_idx").on(table.buyer_id),
    sellerIdx: index("escrow_transactions_seller_idx").on(table.seller_id),
  }),
);

export const escrow_transaction_messages = pgTable(
  "escrow_transaction_messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    transaction_id: uuid("transaction_id")
      .notNull()
      .references(() => escrow_transactions.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),
    sender_id: uuid("sender_id")
      .notNull()
      .references(() => profiles.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),
    message: text("message").notNull(),
    message_type: text("message_type").notNull().default("system"), // 'chat' | 'dispute_comment' | 'dispute_response' | 'system'
    created_at: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    transactionIdx: index("escrow_transaction_messages_transaction_idx").on(
      table.transaction_id,
      table.created_at,
    ),
  }),
);

export const product_cart = pgTable(
  "product_cart",
  {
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
    quantity: integer("quantity").notNull().default(1), // NEW - requires migration
    customization_key: text("customization_key").notNull().default(""),
    selected_customisations: jsonb("selected_customisations")
      .notNull()
      .default([]),
    calculated_unit_price: numeric("calculated_unit_price", {
      precision: 10,
      scale: 2,
    })
      .notNull()
      .default("0.00"),
    line_total: numeric("line_total", { precision: 10, scale: 2 })
      .notNull()
      .default("0.00"),
    street: text("street"),
    city: text("city"),
    town: text("town"),
    province: text("province"),
    postalCode: text("postal_code"),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    profileListingUnique: unique("product_cart_profile_listing_unique").on(
      table.profile_id,
      table.listing_id,
      table.customization_key,
    ), // NEW - requires migration
  }),
);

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
  value: text("value").default("").notNull().unique(),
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

// ============================================================
// SERVICE CONVERSATIONS (chat between client and business)
// ============================================================
export const service_conversations = pgTable("service_conversations", {
  id: uuid("id").defaultRandom().primaryKey().notNull(), // NEW - requires migration
  listing_id: uuid("listing_id")
    .notNull()
    .references(() => listing.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }), // NEW - requires migration
  business_id: uuid("business_id")
    .notNull()
    .references(() => businesses.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }), // NEW - requires migration
  customer_profile_id: uuid("customer_profile_id")
    .notNull()
    .references(() => profiles.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }), // NEW - requires migration
  service_form_id: uuid("service_form_id"), // NEW - requires migration
  latest_message_at: timestamp("latest_message_at", {
    withTimezone: true,
    mode: "string",
  }).defaultNow(), // NEW - requires migration
  first_customer_message_at: timestamp("first_customer_message_at", {
    withTimezone: true,
    mode: "string",
  }), // for response rate analytics
  first_business_reply_at: timestamp("first_business_reply_at", {
    withTimezone: true,
    mode: "string",
  }), // for first-response latency analytics
  created_at: timestamp("created_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(), // NEW - requires migration
  updated_at: timestamp("updated_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(), // NEW - requires migration
});

// ============================================================
// SERVICE MESSAGES
// ============================================================
export const service_messages = pgTable("service_messages", {
  id: uuid("id").defaultRandom().primaryKey().notNull(), // NEW - requires migration
  conversation_id: uuid("conversation_id")
    .notNull()
    .references(() => service_conversations.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }), // NEW - requires migration
  sender_profile_id: uuid("sender_profile_id")
    .notNull()
    .references(() => profiles.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }), // NEW - requires migration
  sender_role: text("sender_role").notNull().default("CUSTOMER"), // NEW - requires migration
  body: text("body").notNull().default(""), // NEW - requires migration
  image_urls: text("image_urls").array().notNull().default([]),
  attachments: jsonb("attachments").notNull().default([]),
  metadata: jsonb("metadata"), // NEW - requires migration
  read_at: timestamp("read_at", {
    withTimezone: true,
    mode: "string",
  }), // NEW - requires migration
  created_at: timestamp("created_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(), // NEW - requires migration
});

// ============================================================
// SERVICE FORMS (business-defined forms per service section)
// ============================================================
export const service_forms = pgTable("service_forms", {
  id: uuid("id").defaultRandom().primaryKey().notNull(), // NEW - requires migration
  listing_id: uuid("listing_id").references(() => listing.id, {
    onDelete: "cascade",
    onUpdate: "cascade",
  }), // Legacy linkage kept for compatibility during section migration
  section_id: uuid("section_id").references(() => business_sections.id, {
    onDelete: "cascade",
    onUpdate: "cascade",
  }), // NEW - section-level form scope
  business_id: uuid("business_id")
    .notNull()
    .references(() => businesses.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }), // NEW - requires migration
  title: text("title").notNull().default("Service Inquiry Form"), // NEW - requires migration
  description: text("description").default(""), // NEW - requires migration
  is_active: boolean("is_active").notNull().default(true), // NEW - requires migration
  created_at: timestamp("created_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(), // NEW - requires migration
  updated_at: timestamp("updated_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(), // NEW - requires migration
});

// ============================================================
// SERVICE FORM FIELDS
// ============================================================
export const service_form_fields = pgTable("service_form_fields", {
  id: uuid("id").defaultRandom().primaryKey().notNull(), // NEW - requires migration
  form_id: uuid("form_id")
    .notNull()
    .references(() => service_forms.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }), // NEW - requires migration
  field_key: text("field_key").notNull(), // NEW - requires migration
  label: text("label").notNull(), // NEW - requires migration
  field_type: text("field_type").notNull().default("text"), // NEW - requires migration
  placeholder: text("placeholder").default(""), // NEW - requires migration
  options: text("options").array().default([]), // NEW - requires migration
  required: boolean("required").notNull().default(false), // NEW - requires migration
  display_order: integer("display_order").notNull().default(0), // NEW - requires migration
  created_at: timestamp("created_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(), // NEW - requires migration
});

// ============================================================
// SERVICE FORM SUBMISSIONS (snapshot-based)
// ============================================================
export const service_form_submissions = pgTable("service_form_submissions", {
  id: uuid("id").defaultRandom().primaryKey().notNull(), // NEW - requires migration
  conversation_id: uuid("conversation_id")
    .notNull()
    .references(() => service_conversations.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }), // NEW - requires migration
  form_id: uuid("form_id")
    .notNull()
    .references(() => service_forms.id, {
      onDelete: "restrict",
      onUpdate: "cascade",
    }), // NEW - requires migration
  submitted_by_profile_id: uuid("submitted_by_profile_id")
    .notNull()
    .references(() => profiles.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }), // NEW - requires migration
  form_snapshot: jsonb("form_snapshot").notNull(), // NEW - requires migration
  submitted_at: timestamp("submitted_at", {
    withTimezone: true,
    mode: "string",
  })
    .defaultNow()
    .notNull(), // NEW - requires migration
});

// ============================================================
// SERVICE FORM RESPONSES
// ============================================================
export const service_form_responses = pgTable("service_form_responses", {
  id: uuid("id").defaultRandom().primaryKey().notNull(), // NEW - requires migration
  submission_id: uuid("submission_id")
    .notNull()
    .references(() => service_form_submissions.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }), // NEW - requires migration
  field_id: uuid("field_id").references(() => service_form_fields.id, {
    onDelete: "set null",
    onUpdate: "cascade",
  }), // NEW - requires migration
  field_key: text("field_key").notNull(), // NEW - requires migration
  response_value: text("response_value").default(""), // NEW - requires migration
  response_values: text("response_values").array().default([]), // NEW - requires migration
  created_at: timestamp("created_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(), // NEW - requires migration
});

// ============================================================
// QUOTES
// ============================================================
export const quotes = pgTable("quotes", {
  id: uuid("id").defaultRandom().primaryKey().notNull(), // NEW - requires migration
  conversation_id: uuid("conversation_id")
    .notNull()
    .references(() => service_conversations.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }), // NEW - requires migration
  created_by_profile_id: uuid("created_by_profile_id")
    .notNull()
    .references(() => profiles.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }), // NEW - requires migration
  status: text("status").notNull().default("pending"), // NEW - requires migration
  currency: text("currency").notNull().default("ZAR"), // NEW - requires migration
  subtotal: numeric("subtotal", { precision: 10, scale: 2 })
    .notNull()
    .default("0.00"), // NEW - requires migration
  total: numeric("total", { precision: 10, scale: 2 })
    .notNull()
    .default("0.00"), // NEW - requires migration
  notes: text("notes").default(""), // NEW - requires migration
  terms: text("terms").default(""), // NEW - requires migration
  // Optional booking slot proposed by the seller on the quote.
  // Distinct from service_milestones.expected_date, which is a display-only
  // per-milestone target date rather than a booking time.
  scheduled_start: timestamp("scheduled_start", {
    withTimezone: true,
    mode: "string",
  }),
  scheduled_end: timestamp("scheduled_end", {
    withTimezone: true,
    mode: "string",
  }),
  accepted_at: timestamp("accepted_at", {
    withTimezone: true,
    mode: "string",
  }), // NEW - requires migration
  declined_at: timestamp("declined_at", {
    withTimezone: true,
    mode: "string",
  }), // NEW - requires migration
  tradesafe_transaction_id: text("tradesafe_transaction_id").default(""), // NEW - requires migration
  tradesafe_checkout_link: text("tradesafe_checkout_link").default(""), // NEW - requires migration
  created_at: timestamp("created_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(), // NEW - requires migration
  updated_at: timestamp("updated_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(), // NEW - requires migration
});

// ============================================================
// QUOTE LINE ITEMS
// ============================================================
export const quote_line_items = pgTable("quote_line_items", {
  id: uuid("id").defaultRandom().primaryKey().notNull(), // NEW - requires migration
  quote_id: uuid("quote_id")
    .notNull()
    .references(() => quotes.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }), // NEW - requires migration
  description: text("description").notNull(), // NEW - requires migration
  quantity: numeric("quantity", { precision: 10, scale: 2 })
    .notNull()
    .default("1.00"),
  unit_price: numeric("unit_price", { precision: 10, scale: 2 })
    .notNull()
    .default("0.00"),
  line_total: numeric("line_total", { precision: 10, scale: 2 })
    .notNull()
    .default("0.00"),
  amount: numeric("amount", { precision: 10, scale: 2 })
    .notNull()
    .default("0.00"), // NEW - requires migration
  display_order: integer("display_order").notNull().default(0), // NEW - requires migration
  created_at: timestamp("created_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(), // NEW - requires migration
});

// ============================================================
// SERVICE MILESTONES
// ============================================================
export const service_milestones = pgTable("service_milestones", {
  id: uuid("id").defaultRandom().primaryKey().notNull(), // NEW - requires migration
  quote_id: uuid("quote_id")
    .notNull()
    .references(() => quotes.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }), // NEW - requires migration
  title: text("title").notNull(), // NEW - requires migration
  description: text("description").default(""), // NEW - requires migration
  percentage: numeric("percentage", { precision: 5, scale: 2 })
    .notNull()
    .default("0.00"), // NEW - requires migration
  amount: numeric("amount", { precision: 10, scale: 2 })
    .notNull()
    .default("0.00"), // NEW - requires migration
  expected_date: timestamp("expected_date", {
    withTimezone: true,
    mode: "string",
  }),
  status: text("status").notNull().default("pending"), // NEW - requires migration
  display_order: integer("display_order").notNull().default(0), // NEW - requires migration
  completed_at: timestamp("completed_at", {
    withTimezone: true,
    mode: "string",
  }), // NEW - requires migration
  created_at: timestamp("created_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(), // NEW - requires migration
  updated_at: timestamp("updated_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(), // NEW - requires migration
});

// ============================================================
// SERVICE MILESTONE ALLOCATIONS (maps local milestones to TradeSafe allocations)
// ============================================================
export const service_milestone_allocations = pgTable(
  "service_milestone_allocations",
  {
    id: uuid("id").defaultRandom().primaryKey().notNull(), // NEW - requires migration
    milestone_id: uuid("milestone_id")
      .notNull()
      .references(() => service_milestones.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }), // NEW - requires migration
    quote_id: uuid("quote_id")
      .notNull()
      .references(() => quotes.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }), // NEW - requires migration
    sequence_number: integer("sequence_number").notNull().default(0), // NEW - requires migration
    tradesafe_transaction_id: text("tradesafe_transaction_id").default(""), // NEW - requires migration
    tradesafe_allocation_id: text("tradesafe_allocation_id").default(""), // NEW - requires migration
    amount: numeric("amount", { precision: 10, scale: 2 })
      .notNull()
      .default("0.00"),
    description: text("description").notNull().default(""),
    metadata: jsonb("metadata").notNull().default({}),
    state: text("state"), // TradeSafe state—must be explicitly assigned from API, no local default
    attempt_count: integer("attempt_count").notNull().default(0),
    started_at: timestamp("started_at", {
      withTimezone: true,
      mode: "string",
    }),
    completed_at: timestamp("completed_at", {
      withTimezone: true,
      mode: "string",
    }),
    last_synced_at: timestamp("last_synced_at", {
      withTimezone: true,
      mode: "string",
    }),
    released_at: timestamp("released_at", {
      withTimezone: true,
      mode: "string",
    }),
    cancelled_at: timestamp("cancelled_at", {
      withTimezone: true,
      mode: "string",
    }),
    created_at: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    })
      .defaultNow()
      .notNull(), // NEW - requires migration
    updated_at: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    })
      .defaultNow()
      .notNull(), // NEW - requires migration
    tradesafe_fixed_fee: numeric("tradesafe_fixed_fee", {
      precision: 10,
      scale: 2,
    }).default("5.00"),
    payment_processing_fee: numeric("payment_processing_fee", {
      precision: 10,
      scale: 2,
    }).default("0.00"),
    vat_on_fees: numeric("vat_on_fees", {
      precision: 10,
      scale: 2,
    }).default("0.00"),
    platform_fee: numeric("platform_fee", {
      precision: 10,
      scale: 2,
    }).default("0.00"),
    total_payable: numeric("total_payable", {
      precision: 12,
      scale: 2,
    }).default("0.00"),
    milestone_amount: numeric("milestone_amount", {
      precision: 12,
      scale: 2,
    }).default("0.00"),
  },
);

export const tradesafe_event_logs = pgTable("tradesafe_event_logs", {
  id: uuid("id").defaultRandom().primaryKey().notNull(),
  event_id: text("event_id").notNull().default(""),
  event_type: text("event_type").notNull().default(""),
  source: text("source").notNull().default("webhook"),
  payload: jsonb("payload").notNull().default({}),
  processing_status: text("processing_status").notNull().default("pending"),
  error: text("error").notNull().default(""),
  processed_at: timestamp("processed_at", {
    withTimezone: true,
    mode: "string",
  }),
  created_at: timestamp("created_at", {
    withTimezone: true,
    mode: "string",
  })
    .defaultNow()
    .notNull(),
  updated_at: timestamp("updated_at", {
    withTimezone: true,
    mode: "string",
  })
    .defaultNow()
    .notNull(),
});

// ============================================================
// TRADESAFE RECONCILIATION JOBS (durable delayed execution for 24h fund release)
// ============================================================
export const tradesafe_reconciliation_jobs = pgTable(
  "tradesafe_reconciliation_jobs",
  {
    id: uuid("id").defaultRandom().primaryKey().notNull(),
    allocation_id: uuid("allocation_id")
      .notNull()
      .references(() => service_milestone_allocations.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),
    transaction_id: text("transaction_id").notNull().default(""),
    tradesafe_allocation_id: text("tradesafe_allocation_id").notNull(),
    quote_id: uuid("quote_id")
      .notNull()
      .references(() => quotes.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),
    run_at: timestamp("run_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    status: text("status").notNull().default("pending"), // pending | processing | completed | failed | cancelled
    attempts: integer("attempts").notNull().default(0),
    max_attempts: integer("max_attempts").notNull().default(5),
    last_error: text("last_error").default(""),
    locked_at: timestamp("locked_at", { withTimezone: true, mode: "string" }),
    locked_by: text("locked_by"),
    result: jsonb("result"),
    job_type: text("job_type").notNull().default("poll_state_sync"),
    created_at: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    })
      .defaultNow()
      .notNull(),
    updated_at: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    runAtStatusIdx: index("tradesafe_jobs_run_at_status_idx").on(
      table.run_at,
      table.status,
    ),
    allocationIdIdx: index("tradesafe_jobs_allocation_id_idx").on(
      table.allocation_id,
    ),
    transactionIdIdx: index("tradesafe_jobs_transaction_id_idx").on(
      table.transaction_id,
    ),
    statusIdx: index("tradesafe_jobs_status_idx").on(table.status),
    // Only ONE *pending* job per (allocation, type) is allowed. A partial unique
    // index (WHERE status = 'pending') enforces this without constraining
    // completed/failed rows — so a later job of the same type can still be
    // created and transition to a terminal status without a unique violation.
    dedupePendingUnique: uniqueIndex("tradesafe_job_dedup_pending_idx")
      .on(table.allocation_id, table.job_type)
      .where(sql`${table.status} = 'pending'`),
  }),
);

// ============================================================
// LISTING VIEWS (tracks detail page visits for analytics)
// ============================================================
export const listing_views = pgTable(
  "listing_views",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    listing_id: uuid("listing_id")
      .notNull()
      .references(() => listing.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),
    business_id: uuid("business_id")
      .notNull()
      .references(() => businesses.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),
    profile_id: uuid("profile_id").references(() => profiles.id, {
      onDelete: "set null",
      onUpdate: "cascade",
    }), // nullable for anonymous views
    impression_type: text("impression_type").notNull().default("view"), // 'view', 'add_to_cart', 'share'
    created_at: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    businessIdCreatedAtIdx: index("listing_views_business_created_idx").on(
      table.business_id,
      table.created_at,
    ),
    listingIdCreatedAtIdx: index("listing_views_listing_created_idx").on(
      table.listing_id,
      table.created_at,
    ),
  }),
);

// ============================================================
// COST ITEMS (reusable cost templates per business)
// ============================================================
export const cost_items = pgTable(
  "cost_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    business_id: uuid("business_id")
      .notNull()
      .references(() => businesses.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),
    name: text("name").notNull(), // e.g. "Chicken Breast", "Fuel", "Packaging"
    default_cost: numeric("default_cost", { precision: 10, scale: 2 }), // optional fallback
    unit: text("unit").notNull(), // e.g. "kg", "unit", "litre"
    created_at: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updated_at: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    businessIdIdx: index("cost_items_business_id_idx").on(table.business_id),
  }),
);

// ============================================================
// COST ENTRIES (monthly cost submissions)
// ============================================================
export const cost_entries = pgTable(
  "cost_entries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    cost_item_id: uuid("cost_item_id")
      .notNull()
      .references(() => cost_items.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),
    business_id: uuid("business_id")
      .notNull()
      .references(() => businesses.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),
    cost_per_unit: numeric("cost_per_unit", {
      precision: 10,
      scale: 2,
    }).notNull(),
    quantity: numeric("quantity", { precision: 12, scale: 2 }).notNull(),
    total_cost: numeric("total_cost", { precision: 12, scale: 2 }).notNull(), // auto-calculated
    entry_date: timestamp("entry_date", {
      withTimezone: true,
      mode: "string",
    }).notNull(), // exact date of submission
    month_bucket: text("month_bucket").notNull(), // YYYY-MM for grouping
    created_at: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    businessMonthIdx: index("cost_entries_business_month_idx").on(
      table.business_id,
      table.month_bucket,
    ),
    costItemIdx: index("cost_entries_cost_item_idx").on(table.cost_item_id),
  }),
);

// ============================================================
// REVIEWS (transaction-locked, buyer-only in v1)
// ============================================================
export const reviews = pgTable(
  "reviews",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    transaction_type: text("transaction_type").notNull(), // 'product' | 'service'
    transaction_id: uuid("transaction_id").notNull(), // orders.id or quotes.id
    business_id: uuid("business_id")
      .notNull()
      .references(() => businesses.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),
    reviewer_profile_id: uuid("reviewer_profile_id")
      .notNull()
      .references(() => profiles.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),
    reviewee_profile_id: uuid("reviewee_profile_id")
      .notNull()
      .references(() => profiles.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),
    rating: real("rating").notNull(), // 0.5-5.0 in half-star increments
    comment: text("comment").default(""),
    created_at: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    uniqueTransactionReview: unique("reviews_transaction_reviewer_unique").on(
      table.transaction_type,
      table.transaction_id,
      table.reviewer_profile_id,
    ),
    businessIdIdx: index("reviews_business_id_idx").on(table.business_id),
    businessCreatedIdx: index("reviews_business_created_idx").on(
      table.business_id,
      table.created_at,
    ),
  }),
);

// ============================================================
// ANALYTICS DAILY ROLLUPS (pre-aggregated metrics, optional for now)
// ============================================================
export const analytics_daily_rollups = pgTable(
  "analytics_daily_rollups",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    business_id: uuid("business_id")
      .notNull()
      .references(() => businesses.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),
    date: timestamp("date", { withTimezone: true, mode: "date" }).notNull(), // YYYY-MM-DD bucket
    total_orders: integer("total_orders").default(0),
    completed_orders: integer("completed_orders").default(0),
    total_revenue: numeric("total_revenue", {
      precision: 12,
      scale: 2,
    }).default("0.00"),
    unique_customers: integer("unique_customers").default(0),
    total_listing_views: integer("total_listing_views").default(0),
    created_at: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updated_at: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    businessDateIdx: unique("analytics_daily_rollups_business_date_unique").on(
      table.business_id,
      table.date,
    ),
  }),
);

// ============================================================
// ARBITRATION EVIDENCE
// Files + descriptions submitted by buyer or seller during
// platform-mediated arbitration (FUNDS_FROZEN_FOR_DISPUTE).
// ============================================================
export const arbitration_evidence = pgTable("arbitration_evidence", {
  id: uuid("id").defaultRandom().primaryKey(),
  escrow_transaction_id: uuid("escrow_transaction_id")
    .notNull()
    .references(() => escrow_transactions.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }),
  submitter_id: uuid("submitter_id")
    .notNull()
    .references(() => profiles.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }),
  submitter_role: text("submitter_role").notNull(), // 'buyer' | 'seller'
  description: text("description").default(""),
  // Storage paths in the dispute-evidence Supabase bucket
  file_paths: text("file_paths").array().default([]),
  created_at: timestamp("created_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(),
});

// ============================================================
// ARBITRATION DECISIONS
// Admin rulings recorded in the platform dashboard.
// ============================================================
export const arbitration_decisions = pgTable("arbitration_decisions", {
  id: uuid("id").defaultRandom().primaryKey(),
  escrow_transaction_id: uuid("escrow_transaction_id")
    .notNull()
    .references(() => escrow_transactions.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }),
  admin_email: text("admin_email").notNull(),
  // 'full_refund_buyer' | 'full_release_seller' | 'partial_refund' | 'escalate_tradesafe'
  decision_type: text("decision_type").notNull(),
  partial_refund_buyer_amount: numeric("partial_refund_buyer_amount", {
    precision: 12,
    scale: 2,
  }),
  decision_notes: text("decision_notes").default(""),
  executed_at: timestamp("executed_at", {
    withTimezone: true,
    mode: "string",
  }),
  created_at: timestamp("created_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(),
});

// ============================================================
// ARBITRATION CONSENT REQUESTS
// Sent by admin before executing a full refund / full release ruling.
// Both parties must consent within 24 hours or it auto-escalates to TradeSafe.
// ============================================================
export const arbitration_consent_requests = pgTable(
  "arbitration_consent_requests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    escrow_transaction_id: uuid("escrow_transaction_id")
      .notNull()
      .references(() => escrow_transactions.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),
    // 'full_refund_buyer' | 'full_release_seller'
    action_type: text("action_type").notNull(),
    admin_notes: text("admin_notes").default(""),
    admin_email: text("admin_email").notNull(),
    buyer_consented_at: timestamp("buyer_consented_at", {
      withTimezone: true,
      mode: "string",
    }),
    buyer_rejected_at: timestamp("buyer_rejected_at", {
      withTimezone: true,
      mode: "string",
    }),
    seller_consented_at: timestamp("seller_consented_at", {
      withTimezone: true,
      mode: "string",
    }),
    seller_rejected_at: timestamp("seller_rejected_at", {
      withTimezone: true,
      mode: "string",
    }),
    expires_at: timestamp("expires_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    executed_at: timestamp("executed_at", {
      withTimezone: true,
      mode: "string",
    }),
    created_at: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    })
      .defaultNow()
      .notNull(),
  },
);
