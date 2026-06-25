# Guide Capture Scripts

Repeatable pipeline to seed demo data and capture screenshots for `/guides/*` pages.

## Prerequisites

- `npm run dev` running on port 3000 (Turbopack)
- `.env` with `DATABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- Dev database only — the seed aborts if `DATABASE_URL` contains `prod` (case-insensitive)

## Run Order

```bash
# 1. Patch auth metadata + upsert profiles/business
npm run guide:seed

# 2. (Optional) Reset and re-seed from scratch
npm run guide:seed:reset

# 3. Capture screenshots (dev server must be running)
npm run guide:capture
```

Output PNGs land in `public/guide-shots/{id}-{viewport}.png`.

## Seeded Demo Users

| Role   | Email                         | Password  |
|--------|-------------------------------|-----------|
| Seller | mkhontolefa90@gmail.com       | 11111111  |
| Buyer  | 2429621@students.wits.ac.za   | 11111111  |

## Teardown

All seeded rows hang off `businesses.id = de70de70-0000-4000-8000-000000000001`.
Delete that row (cascade) to remove all seed data:

```sql
DELETE FROM businesses WHERE id = 'de70de70-0000-4000-8000-000000000001';
```

Or re-run `npm run guide:seed:reset` which does the same via Drizzle.

## TODO_MANUAL Shots

These shots require a live TradeSafe token and cannot be automated:

| Shot ID            | Page                              | Notes |
|--------------------|-----------------------------------|-------|
| `buy-08-finances`  | /customer-dashboard/finances      | Buyer wallet — needs `profiles.tradesafe_token` set |
| `deliver-07-finances` | /dashboard/finances            | Seller wallet — needs `profiles.tradesafe_token` set |
| `quote-10-finances` | /customer-dashboard/finances     | Buyer milestone history — same requirement |

Capture these manually in a browser session with a real TradeSafe token configured.

## Notes

- `@supabase/ssr` v0.8.0: session stored as raw JSON in cookie `sb-<project-ref>-auth-token`,
  chunked at 3600 chars if large (chunks named `.0`, `.1`, ...).
- The manifest `app/guides/guide-shots.manifest.json` is the source of truth for the capture loop.
  Update it if guide routes change; don't let it drift from the `<Shot>` props.
- `deliver-03/04/05/06` shots use `/dashboard/chats/[conversationId]` (corrected from the
  `/dashboard/orders/[orderId]` written in the guide source — milestone data is in the chat view).
