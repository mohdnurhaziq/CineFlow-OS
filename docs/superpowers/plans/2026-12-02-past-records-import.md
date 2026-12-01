# Past Records Import Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The studio owner uploads a CSV of past clients, jobs and payments; CineFlow previews it, saves it all-or-nothing as ordinary delivered bookings and invoices, sends nothing, and later invites the clients to their accounts when the owner chooses.

**Architecture:** A framework-free parser (`lib/past-records/parse.ts`) turns CSV text into rows, clients, problems and totals. A transaction function (`lib/past-records/save.ts`) writes clients, bookings and invoices marked with a `PastImport` batch. Owner-only server actions (`lib/actions/past-records.ts`) wrap preview, save, undo and invites. Small changes make past jobs behave: delivered status, photos link on the job page, galleries that start delivered with no call sheet.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript, Prisma/SQLite, Tailwind 4, the e2e harness (`pnpm test:e2e`).

**Spec:** `docs/superpowers/specs/2026-12-02-past-records-import-design.md`

## Global Constraints

- Owner-only on the server for every action: `requireOwner(tenantId)` from `lib/auth/guard.ts` (it lets the super-admin through). Never a team "tick".
- Nothing is sent at import time: no `sendNotification`, no `sendPlatformEmail`, no WhatsApp.
- CSV only, up to **2,000 data rows** and **2 MB**; dates `DD/MM/YYYY` (zeros optional, e.g. `5/3/2023`) or `YYYY-MM-DD`; never `MM/DD/YYYY`.
- Template header, exactly: `client_name,client_email,client_phone,job_date,job_title,total_price,amount_paid,payment_method,payment_date,photos_link,notes`.
- Payment methods: `CASH`, `BANK_TRANSFER`, `QR_CODE`, `CARD`; blank means `CASH`.
- Past bookings: status `DELIVERED`, no slot, `targetDate`, `completedAt`, `deliveredAt` and `createdAt` at the job date.
- Past invoices: numbers `PAST-0001`… from a per-studio counter; paid one is `BOOKING_DEPOSIT`, balance is `BOOKING_BALANCE`; `createdAt` = payment date (paid) or import time (balance).
- Undo only within **7 days** and while no client the batch created has been invited, has an invite link, or has set up an account.
- Every UI control labelled, 44px targets, light and dark, works at 320px.
- Never add Co-Authored-By or Generated-with lines to commits. Run `python -m graphify update .` after code changes.

## Review Focus

1. **A CSV saved by Excel**: byte-order mark, CRLF, quoted fields with commas, quotes and line breaks, trailing empty rows, dates reformatted to `5/3/2023`, amounts like `1,200.50`. Expected: read correctly. (Task 2 tests.)
2. **The same file imported twice** (re-upload, double press). Expected: the preview warns "N jobs look already imported", and the Add button can't send twice. (Tasks 2–3 tests.)
3. **An email that is a team member's or the owner's, or a client who already has a password.** Expected: staff email is a problem; an existing client keeps their name, phone and password, and gets the jobs. (Task 3 tests.)
4. **A team member calling the actions directly**, whatever their role settings. Expected: refused, nothing saved. (Task 3 tests; Tier 10 guard scan.)
5. **A past job in the rest of the app**: schedule "upcoming", dashboard active work, a gallery started later, invoice numbering for the next live booking. Expected: never upcoming or active; gallery delivered with no call sheet; next live invoice keeps its `INV-<year>-` number. (Task 4 tests.)

---

### Task 1: Database fields

**Files:**
- Modify: `prisma/schema.prisma`
- Create: `prisma/migrations/20261202090000_past_records_import/migration.sql`

**Interfaces:**
- Produces:
  - `model PastImport { id String @id @default(cuid()); tenantId String; createdById String; fileName String; clientCount Int; bookingCount Int; invoiceCount Int; createdAt DateTime @default(now()); removedAt DateTime?; tenant Tenant @relation(onDelete: Cascade) }` with `@@index([tenantId])`.
  - `importId String?` (relation to `PastImport`, `onDelete: SetNull`, indexed) on `User`, `ClientBooking` and `MilestoneInvoice`.
  - `User.invitedAt DateTime?`; `ClientBooking.staffNote String?`; `Tenant.pastInvoiceSeq Int @default(0)`.

- [ ] **Step 1: Add the fields and model to `prisma/schema.prisma`** as above, with a one-line comment on each saying what it is for.
- [ ] **Step 2: Write the migration** with `npx prisma migrate diff --from-migrations prisma/migrations --to-schema-datamodel prisma/schema.prisma --shadow-database-url file:./shadow.db --script > prisma/migrations/20261202090000_past_records_import/migration.sql`, then delete `shadow.db`.
- [ ] **Step 3: Check it**

Run: `pnpm db:check-migrations && npx prisma generate && npx tsc --noEmit`
Expected: "The recorded database changes match the schema." and no type errors.

- [ ] **Step 4: Commit**: `feat(past-records): fields for imported past records`

---

### Task 2: Reading the spreadsheet

**Files:**
- Create: `lib/past-records/parse.ts`
- Test: `tests/e2e/tier57-past-records.test.ts` (new; register `runTier57PastRecordsTests` in `tests/e2e/runner.ts` after Tier 56)

**Interfaces:**
- Produces:
  - `PAST_RECORDS_HEADER: readonly string[]` (the header above); `pastRecordsTemplateCsv(): string` (header plus two example rows).
  - `parseCsv(text: string): string[][]`: RFC 4180 with BOM, CRLF, quotes; drops fully empty rows.
  - `parsePastRecords(text: string, ctx: { today: string /* YYYY-MM-DD in the studio's zone */; staffEmails: Set<string>; clientEmails: Set<string>; alreadyImported: Set<string> /* key `${email}|${jobDate}|${title.toLowerCase()}` */ }): PastRecordsPreview`
  - `PastRecordsPreview = { rows: PastRow[]; clients: { email: string; name: string; phone: string; existing: boolean }[]; problems: { row: number; column?: string; message: string }[]; warnings: { row?: number; message: string }[]; totals: { clients: number; existingClients: number; jobs: number; paid: number; owed: number } }`
  - `PastRow = { row: number; name: string; email: string; phone: string; jobDate: string; title: string; total: number | null; paid: number; method: "CASH" | "BANK_TRANSFER" | "QR_CODE" | "CARD"; paymentDate: string; photosLink: string | null; notes: string | null }` (dates as `YYYY-MM-DD`; `row` is the spreadsheet row number, header = 1).

- [ ] **Step 1: Write the failing tests** `T57-CSV-01..03` and `T57-PARSE-01..08`:
  - CSV: BOM and CRLF removed; `"Tan, Mei"` is one cell; `"He said ""hi"""` → `He said "hi"`; a quoted cell with a line break stays one cell; blank trailing rows dropped.
  - A wrong or missing header → one problem `"The first row must be the CineFlow template's column names."`; nothing else checked.
  - More than 2,000 rows → problem `"This file has more than 2,000 rows. Split it into smaller files."`.
  - Dates: `05/03/2023`, `5/3/2023` and `2023-03-05` → `2023-03-05`; `31/02/2023` → problem `"Row 4: job_date 31/02/2023 isn't a real date."`; a date after `today` → problem naming the row; `03/25/2023` → not a real date.
  - Required: blank `client_name`, `client_email`, `job_date` or `job_title` → a problem per row and column; an email without `@` → problem.
  - Money: `1,200.50` → 1200.5; `abc` → problem; `amount_paid` above `total_price` → problem; blank `amount_paid` → 0; `total_price` blank with `amount_paid` filled → problem.
  - Method blank → `CASH`; `cash` (any case) accepted; `PAYPAL` → problem listing the four allowed. Payment date blank → job date.
  - `photos_link` not starting `https://` → problem; any cell longer than 500 characters (notes 2,000) → problem.
  - Grouping: two rows with ` Tan@X.com ` and `tan@x.com` → one client (`tan@x.com`); different names → a warning; staff email → problem `"Row 6: … is a team member's email. Past jobs can only go under a client."`; email in `clientEmails` → `existing: true`; key in `alreadyImported` → warning `"N jobs look already imported."`.
  - Totals: clients, existing clients, jobs, paid sum, owed sum (`total - paid` over rows with a total).
  - A job date more than 30 years before `today` → a warning naming the row (likely a typo, not blocked).
  - The template from `pastRecordsTemplateCsv()` parses with no problems, and is built with `toCsv` from `lib/csv.ts` (which already neutralises formulas in exports).
- [ ] **Step 2: Run to watch them fail**

Run: `DATABASE_URL=file:./test.db npx tsx --import ./tests/e2e/mocks/register.mjs tests/e2e/.t57-only.ts` (a throwaway runner for Tier 57, as for Tier 56; never committed)
Expected: FAIL, `lib/past-records/parse` not found.

- [ ] **Step 3: Implement `lib/past-records/parse.ts`** (no framework, no database imports). Money: strip spaces and commas, then `^\d+(\.\d{1,2})?$`. Dates: `^(\d{1,2})/(\d{1,2})/(\d{4})$` as day/month/year or `^\d{4}-\d{2}-\d{2}$`, checked by round-trip through `Date.UTC`.
- [ ] **Step 4: Run to watch them pass**: same command. Expected: all T57-CSV and T57-PARSE pass.
- [ ] **Step 5: Commit**: `feat(past-records): read and check the past-records spreadsheet`

---

### Task 3: Saving, undo and the owner-only actions

**Files:**
- Create: `lib/past-records/save.ts`, `lib/actions/past-records.ts` (`"use server"`)
- Modify: `tests/e2e/tier57-past-records.test.ts`

**Interfaces:**
- Consumes: `parsePastRecords`, `PastRow` (Task 2); `PastImport` and fields (Task 1).
- Produces:
  - `savePastRecords(tx: Tx, input: { tenantId: string; createdById: string; fileName: string; preview: PastRecordsPreview; now: Date }): Promise<{ importId: string; clients: number; bookings: number; invoices: number }>` (throws if `preview.problems.length > 0`).
  - `nextPastInvoiceNumber(tx: Tx, tenantId: string): Promise<string>`: bumps `Tenant.pastInvoiceSeq`, returns `PAST-` + 4-digit zero-padded number.
  - `removePastImport(tx: Tx, input: { tenantId: string; importId: string; now: Date }): Promise<{ ok: true; removed: { clients: number; bookings: number; invoices: number } } | { ok: false; reason: string }>`.
  - Actions (each starts `await requireOwner(tenantId)`):
    - `previewPastRecordsAction({ tenantId, csv })`
    - `importPastRecordsAction({ tenantId, csv, fileName })`
    - `removePastImportAction({ tenantId, importId })`
    - `listPastImports(tenantId)`
  - Results are `{ success: true; … } | { success: false; message: string }`. The CSV is re-parsed on save; the server never trusts a preview the browser sends.

- [ ] **Step 1: Write the failing tests** `T57-SAVE-01..07`, `T57-UNDO-01..04`, `T57-OWNER-01`. Use `asUser` from `tests/e2e/proposal-helpers.ts`, Lumina's owner and a team member, and emails `t57-<label>-<run>@example.test`.
  - Save: a 3-row file (2 clients, one existing with a password) → 1 new client (`isQuickCreated: true`, `passwordHash` null, `importId` set); the existing one's name, phone and `passwordHash` unchanged.
  - Bookings: `DELIVERED`, `slotId` null, `targetDate`, `completedAt`, `deliveredAt` and `createdAt` at the job date. `packageName` = title; `sessionPrice` = total; `depositPaid` = paid > 0; `depositAmount` = paid; `deliveryUrl` = link; `staffNote` = notes; `paymentMethod` = method; `userId` set.
  - Invoices: total 1000, paid 400 → `BOOKING_DEPOSIT` PAID 400 with `paidAt` = payment date, and `BOOKING_BALANCE` PENDING 600. Fully paid → one PAID. No total → none. Numbers are `PAST-0001`, `PAST-0002`… The next live invoice from `nextInvoiceNumber` still starts `INV-`.
  - Nothing sent: `getNotificationHistory` has no entry for any imported email after saving.
  - All or nothing: a file with one problem saves nothing (counts of users, bookings and invoices unchanged).
  - Re-importing the same file: the preview from `previewPastRecordsAction` carries the "look already imported" warning.
  - Undo: removes the batch's bookings and invoices and the clients it created. A client who existed before stays. Undo is refused with a reason:
    - after `invitedAt` is set on a batch client
    - after a batch client has an `inviteToken`
    - after 7 days (pass `now`)
    - after a project exists for a batch booking
  - Owner only: as a team member with every role setting on, each action returns a failure and saves nothing; as the owner it works.
- [ ] **Step 2: Run to watch them fail**. Expected: FAIL, modules not found.
- [ ] **Step 3: Implement `save.ts` and the actions.**
  - Staff, client and already-imported sets come from the studio's users and its bookings that have an `importId`.
  - `today` is the studio-zone date (use `studioTodayStart` from `lib/slot-time.ts`).
  - Bookings get a `trackingCode` as live bookings do (reuse the existing generator from the booking actions).
  - Save runs in one `db.$transaction` with a 60-second timeout.
  - Don't add these actions to Tier 10's `PUBLIC_ACTIONS`. They call `requireOwner`, so Tier 10's guard scan accepts them.
- [ ] **Step 4: Run Tier 57 and Tier 10**. Expected: all pass.
- [ ] **Step 5: Commit**: `feat(past-records): save, undo and owner-only actions for past records`

---

### Task 4: Past jobs in the rest of CineFlow

**Files:**
- Modify: `lib/bookings/project-promotion.ts` (`provisionProjectForBooking`), `components/account/client-booking-detail-view.tsx`, `lib/bookings/details.ts` if the link isn't passed through
- Modify: `tests/e2e/tier57-past-records.test.ts`

**Interfaces:**
- Consumes: bookings with `importId` (Task 3).
- Produces: no new exports.

- [ ] **Step 1: Write the failing tests** `T57-PAST-01..05`:
  - Gallery start for a past job (`provisionProjectForBooking`):
    - project `status` is `DELIVERED` and no `CallSheet` is made, even for a production category
    - `isFinalBalancePaid` is true when the job has no unpaid invoice (including no price at all) and false with a PENDING balance
  - A live booking's project still starts `PRE_PRODUCTION` with a call sheet for productions.
  - The client's booking page for a delivered past job shows a "View your photos" link to `deliveryUrl` (render `ClientBookingDetailView` with `renderToStaticMarkup` as Tier 56 does). It never shows the "post-production & editing" text.
  - The upcoming schedule (`lib/bookings/schedule.ts`, not `past`) leaves out a past job dated last year.
  - The studio analytics' active-project count doesn't include a past job's project.
- [ ] **Step 2: Run to watch them fail**. Expected: the project status, call sheet and photos-link assertions fail.
- [ ] **Step 3: Implement.**
  - In `provisionProjectForBooking`, read `booking.importId`. When set:
    - status `DELIVERED`
    - skip the call sheet
    - `isFinalBalancePaid = !booking.invoices.some(i => i.status !== "PAID")`
  - In the detail view, add the link for `DELIVERED` with a `deliveryUrl` (`target="_blank" rel="noopener noreferrer"`, 44px).
- [ ] **Step 4: Run Tier 57**. Expected: pass.
- [ ] **Step 5: Commit**: `feat(past-records): past jobs are delivered, with photos and quiet galleries`

---

### Task 5: Inviting

**Files:**
- Create: `lib/past-records/invite.ts`
- Modify: `lib/actions/past-records.ts`, `tests/e2e/tier57-past-records.test.ts`

**Interfaces:**
- Consumes: `issueClientInvite`, `clientInvitePath` (`lib/auth/invite.ts`); `findLogin`, `linkAccountToLogin` (`lib/auth/login.ts`); `hasSetUp` (`lib/auth/set-up.ts`); `sendNotification` (`lib/notifications.ts`, event `STUDIO_UPDATE`); `studioPath`, `studioUrl`.
- Produces:
  - `inviteImportedClient(tenant: { id: string; slug: string; name: string }, userId: string): Promise<{ ok: true; kind: "setPassword" | "signIn" } | { ok: false; reason: string }>`
  - Actions (owner only):
    - `inviteClientAction({ tenantId, clientId })`
    - `inviteNextFromImportAction({ tenantId, importId }) → { success: true; sent: number; failed: { clientId: string; name: string; reason: string }[]; remaining: number }`, which sends to at most **10** not-yet-invited clients per call.

- [ ] **Step 1: Write the failing tests** `T57-INVITE-01..05`:
  - A client with no CineFlow sign-in gets one email to their address:
    - headline "Your account at Lumina CineWorks is ready"
    - the message mentions past bookings and photos
    - the link is a `/register?invite=` link to their account
  - Afterwards `invitedAt` is set and `inviteToken` is not null.
  - A client whose email has a `Login` (another studio) gets "Your past bookings at Lumina CineWorks are in your account" with a link to sign in. Their account is joined to that login (`loginId` set), and the login's `passwordHash` is unchanged.
  - Clients who have set up or were already invited are skipped by invite-next. Repeated calls end with `remaining: 0` and one email each.
  - A failed send (`setSmtpTransportForTests` with a transport that throws) is listed in `failed` with its reason, leaves `invitedAt` null and can be retried.
  - A team member is refused by both actions.
- [ ] **Step 2: Run to watch them fail**. Expected: FAIL, `invite.ts` not found.
- [ ] **Step 3: Implement.** Await `sendNotification` and use its result to decide `ok`. Set `invitedAt` only on success.
- [ ] **Step 4: Run Tier 57 and Tier 10**. Expected: pass.
- [ ] **Step 5: Commit**: `feat(past-records): invite imported clients when the owner chooses`

---

### Task 6: The owner's pages

**Files:**
- Create:
  - `app/[tenantSlug]/admin/clients/import/page.tsx` (owner only: anyone else gets the existing `NoAccess`)
  - `components/admin/clients/past-import/past-import-panel.tsx`
  - `components/admin/clients/past-import/past-import-history.tsx`
  - `app/[tenantSlug]/admin/clients/import/template/route.ts` (CSV download, owner only)
- Modify:
  - `app/[tenantSlug]/admin/clients/page.tsx` and `components/admin/clients/clients-directory.tsx` (an owner-only "Import past records" link)
  - the client page under `app/[tenantSlug]/admin/clients/[clientId]` (an owner-only "Invite to their account" button for an imported client who hasn't set up an account)
- Test: `tests/e2e/tier57-past-records.test.ts`

**Interfaces:**
- Consumes: the Task 3 and Task 5 actions; `pastRecordsTemplateCsv` (Task 2).
- Produces: UI only.

- [ ] **Step 1: Write the failing tests** `T57-UI-01..04`, rendering with `renderToStaticMarkup` as Tier 56 does:
  - The panel, in order:
    - "Download the template"
    - a labelled file input (accept `.csv`)
    - after a preview: totals, then problems as a list naming row and column, then warnings
  - "Add these records" is disabled while there are problems or while saving.
  - The history shows each import's date, counts, "Invite all (N clients)" with a progress line ("Sent 40 of 312"), failures with "Try again", and "Remove this import" with its reason when it isn't allowed.
  - The Clients page shows "Import past records" for the owner and not for a team member. The client page shows "Invite to their account" only to the owner, and only for an imported client who hasn't set up an account.
  - The template route returns `text/csv` with `Content-Disposition: attachment; filename="cineflow-past-records-template.csv"` for the owner, and 403 for a team member.
- [ ] **Step 2: Run to watch them fail.**
- [ ] **Step 3: Implement.** Read the file in the browser with `File.text()`; refuse over 2 MB before sending. Invite-all calls `inviteNextFromImportAction` in a loop while the page is open and shows progress. Confirm dialogs (Radix) for Add, Invite all and Remove state the counts.
- [ ] **Step 4: Run Tier 57, then the full suite**

Run: `pnpm test:e2e`
Expected: `Failed: 0`.

- [ ] **Step 5: Rebuild and check in the browser**: `docker compose up -d --build app`. As Lumina's owner, at 390px and 1280px in light and dark:
  - download the template
  - upload a 5-row file with one bad date, and see the problem
  - fix it and add
  - open a client and see the job delivered with "View your photos"
  - see no email in Mailpit
  - invite one client and see one email
  - undo a second test import
  - as a team member, the button isn't there and the URL shows no access
- [ ] **Step 6: Commit**: `feat(past-records): owner pages to import, invite and undo past records`
