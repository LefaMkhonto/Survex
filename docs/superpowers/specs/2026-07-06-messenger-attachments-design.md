# Messenger document & image attachments — design

## Problem

The service conversation messenger (`components/common/service-conversation-detail.tsx`)
only supports image attachments: `service_messages.image_urls` (text array),
uploaded via `uploadPublicImageFromDataUrl` (image mime types only), rendered
as `<img>` thumbnails with a lightbox. There is no way to send a document
(PDF, Word, Excel, etc.) in a service conversation.

Separately, the new-message email notification
(`sendServiceMessageNotification` → `ServiceMessageEmail`) always renders the
raw `messageBody` text. When a message is attachment-only (empty body), the
email shows an empty quote block with no indication anything was sent.

## Goal

1. Let either party in a service conversation attach documents in addition to
   images, alongside or instead of text.
2. The new-message email states that an attachment was sent (generic text +
   filename for documents), without embedding or linking to the file content
   itself.

## Non-goals

- No change to the escrow/quote/milestone flows, TradeSafe integration, or
  any other part of `service-conversation-detail.tsx` besides the
  composer/message-list attachment handling.
- No migration of `service-message.tsx` onto the in-progress
  `lib/email/theme.ts` / `EmailLayout` consolidation (tracked separately in
  `docs/superpowers/specs/2026-07-06-email-styling-consolidation-design.md`).
  This change reuses `service-message.tsx`'s existing local style objects.
- No new Supabase storage bucket. Documents reuse the existing
  `listing-images` bucket (already used for chat images) under a new
  `chat-documents` folder.
- Existing messages' `image_urls` are left as-is; no backfill into the new
  column.

## Attachment rules

- Allowed document types: PDF, Word (`.doc`/`.docx`), Excel (`.xls`/`.xlsx`),
  plain text (`.txt`), CSV (`.csv`). Rejected otherwise (e.g. no
  executables/zip/unknown types).
- Images: same types already accepted today (`jpeg`, `png`, `webp`, `gif`).
- Limits: max 5 attachments per message (images + documents combined, same
  cap as today), max 10MB per file (decoded size), enforced both client-side
  (before upload) and server-side (in the zod schema / action).
- A message must still have non-empty `body` or at least one attachment
  (existing `superRefine` rule extended to also count new attachments).

## Data model

Add one new column to `service_messages` (`src/db/schema.ts`):

```ts
attachments: jsonb("attachments").array().notNull().default([]),
```

Each element: `{ url: string; name: string; mimeType: string; kind: "image" | "document" }`.

`image_urls` is untouched and keeps rendering old messages exactly as today.
All *new* messages (image or document) are written to `attachments` only —
the composer stops writing to `image_urls` going forward. The message list
renders `image_urls` (legacy, images only) and `attachments` (new, both
kinds) side by side.

Migration: `npx drizzle-kit generate` + `npx drizzle-kit migrate` for the new
column (default `'[]'`, so no backfill needed).

## Storage layer (`src/lib/storage.ts`)

Add `uploadPublicFileFromDataUrl`, a generalization of the existing
`uploadPublicImageFromDataUrl`:

- Accepts a data URL matching `data:<mime>;base64,<data>` for any mime type
  in a combined allow-list (image types already defined in
  `IMAGE_MIME_EXTENSION_MAP` + a new `DOCUMENT_MIME_EXTENSION_MAP`).
- Rejects (throws) on unrecognized mime types.
- Rejects (throws) if decoded buffer exceeds 10MB.
- Same upload/public-URL mechanics as the existing function (same bucket
  param, folder param, `upsert: false`).

`uploadPublicImageFromDataUrl` stays as-is (still used nowhere else needs
touching); the new function supersedes it for the messenger's own upload
calls in `send-service-message.ts` only.

## Validation (`validation/service-chat.ts`)

Replace the messenger's attachment shape:

```ts
export const messageAttachmentSchema = z.object({
  dataUrl: z.string(),
  name: z.string().trim().min(1).max(255),
});

export const sendServiceMessageSchema = z
  .object({
    conversationId: z.string().uuid(),
    body: z.string().trim().max(5000).default(""),
    attachments: z.array(messageAttachmentSchema).max(5).default([]),
  })
  .superRefine((values, ctx) => {
    if (!values.body.trim() && values.attachments.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["body"],
        message: "Message cannot be empty",
      });
    }
  });
```

`imageDataUrls` is removed from this schema (the composer no longer sends
it); `sendServiceMessage` and the `/api/service/messages` POST body both
switch to `attachments`.

## Server action (`actions/send-service-message.ts`)

- Iterate `validatedFields.data.attachments`, call
  `uploadPublicFileFromDataUrl` for each, classify `kind` from the mime type
  (image/* → `"image"`, else `"document"`), and build the `attachments`
  array `{ url, name, mimeType, kind }`.
- Insert `attachments` (not `image_urls`) into `service_messages`.
- Pass an attachment summary into `sendServiceMessageNotification` (see
  Email section) instead of/alongside `messageBody`.
- On upload failure for any single file, fail the whole send (return
  `{ error: ... }`) rather than partially sending — matches current
  all-or-nothing behavior implicit in the existing image loop.

## API routes (signing)

`app/api/service/messages/route.ts`,
`app/api/dashboard/chats/[conversationId]/route.ts`,
`app/api/customer-dashboard/chats/[conversationId]/route.ts` each have a
local `signMessageImages` helper that re-signs `image_urls` via
`getSignedUrlForBucketFile`. Extend each (same shape, so the logic is
duplicated the same way it already is today — no new shared module, matching
existing conventions) to also map over `attachments` and re-sign each
`.url`, returning the same object shape with signed URLs substituted.

## UI (`components/common/service-conversation-detail.tsx`)

- `ConversationMessage` type gains `attachments?: { url; name; mimeType; kind }[]`.
- File input: `accept` widened to include document mime types; still capped
  at 5 total staged attachments (images + documents combined, was
  images-only before).
- Draft state: `draftImages: string[]` (data URLs) is replaced by
  `draftAttachments: { dataUrl: string; name: string; kind: "image" | "document" }[]`.
  Reading a `File` still uses `FileReader.readAsDataURL`; `kind` is derived
  from `file.type`.
- Draft preview strip: images render as today (thumbnail + remove button);
  documents render as a compact chip (file icon + truncated filename +
  remove button), reusing the existing grid layout.
- Sent-message rendering: images continue to render as thumbnails opening
  the lightbox; documents render as a filename chip with a download icon
  that opens the signed URL in a new tab (`<a href={url} target="_blank">`).
  Both kinds are read from `message.attachments`; `message.image_urls` keeps
  rendering exactly as it does today for old messages, positioned above/with
  the new attachments in the same bubble.
- `sendMessage()` posts `{ conversationId, body, attachments: draftAttachments.map(...) }`
  instead of `imageDataUrls`.

## Email (`lib/email/templates/service-message.tsx`, `send-email.ts`)

- `ServiceMessageEmail` gets a new optional prop `attachmentSummary?: string`,
  rendered as its own `<Text style={paragraph}>` line right after the sender
  line (before the quoted body, so it reads naturally whether or not there's
  also a text body).
- `sendServiceMessageNotification` accepts a new param
  `attachments?: { name: string; kind: "image" | "document" }[]` and builds
  the summary string:
  - All images: `"Also sent an image."` (1) or `"Also sent 3 images."` (N>1).
  - All documents: `"Also sent a document: invoice.pdf."` (1, names joined
    with commas if 2-3; `"Also sent 3 documents."` if more than 3 — avoid an
    unbounded list in the email body).
  - Mixed: `"Also sent 2 images and 1 document (invoice.pdf)."` following the
    same singular/plural + name-vs-count rule per kind.
  - No attachments: omit the line entirely (unchanged behavior).
- `messageBody` continues to render exactly as today when non-empty; when
  body is empty and there are attachments, the quote block is skipped
  entirely (only the summary line shows) instead of showing an empty italic
  block.
- `sendServiceMessage` passes `validatedFields.data.attachments.map(a => ({ name: a.name, kind }))`
  through to the notification call (kind computed the same way as for
  storage).

## Verification

No test runner in this repo. Verification is:
1. `npx tsc --noEmit` and `npm run build` clean.
2. Manual run through `npm run dev`: as customer, send (a) text only, (b) one
   image, (c) one document, (d) mixed image+document+text, in a service
   conversation; confirm business side renders both attachment kinds
   correctly (dashboard chats view) and vice versa (customer-dashboard chats
   view); confirm old messages with `image_urls` still render.
3. Read the rendered notification email HTML for each of the above cases
   (via a throwaway render script, not committed) to confirm the
   attachment-summary line reads correctly and no empty quote block appears
   for attachment-only messages.
