-- Data-only migration: correct the "Automative" -> "Automotive" misspelling in
-- the two affected category labels.
--
-- Only the display label changes. The `value` slugs stay as they are
-- ("automativeproduct", "automativeservices") because they are foreign keys in
-- all but name: businesses.category is a text[] of these slugs, so renaming a
-- value would orphan every business already tagged with it and would need a
-- coordinated array_replace over that table. A misspelled slug is invisible to
-- users; a misspelled label is not.
--
-- Guarded on the current spelling so re-running is a no-op, and neither target
-- label already exists, so the UNIQUE constraint on categories.label holds.

UPDATE "categories"
SET "label" = 'Automotive Products'
WHERE "value" = 'automativeproduct'
  AND "label" = 'Automative Products';--> statement-breakpoint

UPDATE "categories"
SET "label" = 'Automotive Services'
WHERE "value" = 'automativeservices'
  AND "label" = 'Automative Services';
