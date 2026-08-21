-- Data-only migration: clean up the categories reference table.
--
-- 1. One row ("Gardening Services") carries the type 'SERVICES ' — plural and
--    trailing space — where every other row uses the singular 'SERVICE'.
--    /api/categories groups by lower(trim(type)), so that row landed under a
--    third 'services' key, and BusinessOnboardingForm only renders the
--    'product' and 'service' groups. The category was therefore impossible for
--    a seller to select. Canonicalise every type to singular upper case.
--
-- 2. Seven labels carry trailing whitespace and one ("Event &  Party Products")
--    a double space. Collapse internal runs of whitespace and trim the ends.
--    Verified against the current rows: no two labels normalise to the same
--    string, so the UNIQUE constraint on categories.label still holds.
--
-- Deliberately NOT changed here: "Automative Products" / "Automative Services"
-- are misspelled ("Automotive"), but renaming a label is a content decision
-- rather than a data-integrity fix, and nothing in the application routes on
-- labels — links use categories.value.

UPDATE "categories"
SET "type" = 'SERVICE'
WHERE lower(btrim("type")) IN ('service', 'services')
  AND "type" <> 'SERVICE';--> statement-breakpoint

UPDATE "categories"
SET "type" = 'PRODUCT'
WHERE lower(btrim("type")) IN ('product', 'products')
  AND "type" <> 'PRODUCT';--> statement-breakpoint

UPDATE "categories"
SET "label" = regexp_replace(btrim("label"), '\s+', ' ', 'g')
WHERE "label" <> regexp_replace(btrim("label"), '\s+', ' ', 'g');
