# Security & Build Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Delete orphaned files and fix all security/data-leakage issues found in the audit, in priority order.

**Architecture:** Targeted, minimal edits to existing files. No new abstractions introduced.

**Tech Stack:** Next.js 16, Drizzle ORM, Supabase SSR, TypeScript.

## Global Constraints
- No test runner; "done" = `npm run build` + `npx tsc --noEmit` pass clean.
- Never modify TradeSafe/escrow logic unless explicitly in scope.
- Path alias `@/*` maps to project root.

---

### Task 1: Delete 7 orphaned tutoring email routes (BUILD BLOCKER)

**Files:**
- Delete: `app/api/emails/confirmLesson/`
- Delete: `app/api/emails/sendLessonLink/`
- Delete: `app/api/emails/lessonsAlmostComplete/`
- Delete: `app/api/emails/lessonsComplete/`
- Delete: `app/api/emails/studentAccepted/`
- Delete: `app/api/emails/tutorApproved/`
- Delete: `app/api/emails/withdrawalConfirmed/`

- [ ] Delete all 7 folders
- [ ] Run `npm run build` — should pass

---

### Task 2: CRITICAL — Unauthenticated user profile lookup

**Files:**
- Modify: `app/api/getUserByEmail/route.ts`

- [ ] Add `getUser()` auth check; return 401 if not authenticated
- [ ] Restrict DB query to only return safe columns: `id`, `name`, `email`

---

### Task 3: HIGH — Fail-open TradeSafe poll auth

**Files:**
- Modify: `app/api/tradesafe/poll/route.ts`

- [ ] Change `isAuthorized`: if `!configuredSecret` return `false` not `true`

---

### Task 4: HIGH — Business route returns all columns unauthenticated

**Files:**
- Modify: `app/api/businesses/route.ts`

- [ ] Replace `db.select().from(businesses)` with explicit column projection (id, name, logo_url, category, location, description)

---

### Task 5: HIGH — Missing HTTP security headers

**Files:**
- Modify: `next.config.ts`

- [ ] Add `headers()` export with X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Strict-Transport-Security, Permissions-Policy

---

### Task 6: LOW — Webhook GET leaks service info

**Files:**
- Modify: `app/api/tradesafe/webhook/route.ts`

- [ ] Replace GET handler body with plain `200 OK`, no JSON body

---

### Task 7: MEDIUM — No MIME type validation on dispute evidence uploads

**Files:**
- Modify: `app/api/disputes/evidence/route.ts`

- [ ] Add MIME type allowlist check; derive extension from `file.type` not `file.name`

---

### Task 8: MEDIUM — sql.raw() unguarded dimension parameter

**Files:**
- Modify: `src/lib/analytics/queries.ts`

- [ ] Add allowlist guard at top of `queryByDimension`

---

### Task 9: Final build verification

- [ ] Run `npm run build`
- [ ] Run `npx tsc --noEmit`
- [ ] Both pass clean
