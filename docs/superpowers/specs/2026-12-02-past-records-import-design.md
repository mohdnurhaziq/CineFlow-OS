# Past records import: design

**Date:** 2026-12-02
**Status:** Draft, for the product's maker to approve
**Size:** a project: a new owner-only page, a spreadsheet import, an invite step and a few changes to how
past records are counted and shown.

## Why

Two situations, both real for studios using CineFlow:

1. **A missed booking.** A job happened but was never recorded.
2. **A studio moving to CineFlow.** It has hundreds of past clients in spreadsheets, with past jobs,
   what was paid, and photos kept elsewhere (usually Google Drive or Dropbox).

Today none of this can go in: staff bookings need an available calendar time, calendar times can't be in
the past, invoices can't be dated before today, and there is no way to add a client except by a booking
or a proposal. So a moving studio starts with an empty CineFlow, and its past clients can't find their
old photos in their account.

## Goals

- The studio owner fills in a CineFlow spreadsheet template and uploads it. CineFlow shows what it will
  add and what is wrong, and adds nothing until the owner confirms.
- Past clients become ordinary client accounts; past jobs become ordinary completed bookings; what was
  paid becomes paid invoices, and any balance an unpaid one.
- Each past job can carry a link to its photos (Drive, Dropbox…). The owner can also add a full
  CineFlow gallery to any past job later, as for any job.
- **Nothing is sent to anyone** when records are added. When the owner is ready, they press **Invite to
  their account** for one client or for all; each gets the existing "set your password" email, then sees
  their past jobs, payments and photos.
- **Only the studio owner** can add past records or invite from them. (The platform super-admin keeps the
  same access, as it has every owner power today, to help a studio move in.)
- A mistaken import can be undone as a whole.

## Not in this change

- Reading a studio's own spreadsheet layout or mapping its columns. The owner uses CineFlow's template.
- Excel (.xlsx) files. The template is CSV, which Excel and Google Sheets open and save.
- Bulk photo upload, moving photos into CineFlow from Drive or Dropbox, or online file storage. Photos
  stay where they are (a link) unless the owner uploads a gallery for a job the existing way.
- Importing proposals, call sheets, equipment, team members or packages.
- Any email, WhatsApp or notification at import time.

## Anti-goals (a failure even if it works)

- A past client gets any message before the owner presses Invite.
- Past money shows up as this month's income, or a past job as upcoming work.
- Past invoices take numbers from this year's sequence (INV-2026-…), leaving gaps or reordering.
- A team member, whatever their role, can see or use the import, the invite-all button or the undo.
- A half-done import: some rows saved and others not.

## Approaches

1. **Save past records as ordinary records, marked with the batch they came from (chosen).** Clients,
   bookings and invoices are the same records as today, so the client account, Clients, Bookings,
   Finance and galleries already show and handle them. Cost: every place that means "upcoming" or "this
   period" has to keep past records out, and invoice numbering needs its own sequence for them.
2. **A separate history area with its own tables.** Can't disturb live work or figures, but every page
   that shows a client's jobs, photos or invoices would read two places, a client who books again sees
   their history split, and galleries for old jobs would need a second version. Decided against.

## The template

One row per past job. Columns, in this order (header row required, names exactly as below):

| Column | Required | Notes |
|---|---|---|
| `client_name` | yes | |
| `client_email` | yes | Becomes their sign-in. *(my call: see "Calls to check")* |
| `client_phone` | no | |
| `job_date` | yes | `DD/MM/YYYY` or `YYYY-MM-DD`. Must be today or earlier. |
| `job_title` | yes | Package or description, e.g. "Wedding — full day". |
| `total_price` | no | In the studio's currency, numbers only. Blank means no invoices for this job. |
| `amount_paid` | no | Blank means 0. Can't be more than `total_price`. |
| `payment_method` | no | `CASH`, `BANK_TRANSFER`, `QR_CODE` or `CARD`. Blank means `CASH`. |
| `payment_date` | no | Same formats as `job_date`. Blank means the job date. |
| `photos_link` | no | Must start with `https://`. |
| `notes` | no | Studio-only note, never shown to the client. |

Rows with the same email (ignoring case and spaces) are one client with several jobs. The first row's
name and phone are used; differing names are listed as a warning, not an error.

The owner downloads the template from the import page, with two example rows they delete.

## The import page

Owner only: **Clients → Import past records** (the button is not shown to anyone else, and the page and
its server actions refuse anyone else).

1. **Download the template** and a short "how to fill it in" note.
2. **Choose the CSV file.** Up to 2,000 rows and 2 MB. *(my call: covers "hundreds of clients" with room)*
3. **Preview**, before anything is saved:
   - Totals: "312 clients (40 already in CineFlow), 540 past jobs, RM 186,400 paid, RM 3,200 still owed".
   - **Problems**, by row number and column, in plain words ("Row 14: the job date 31/02/2023 isn't a
     real date"). Any problem blocks saving; the owner fixes the file and chooses it again.
   - **Warnings** that don't block: the same email with different names; an email that already belongs
     to a client here (their jobs are added to that client); a job date years before the studio's
     records began.
   - An email that belongs to the studio's owner or a team member is a **problem**: past jobs can't be
     put under a staff account.
4. **Add these records.** All rows are saved together or none are. Then a summary and a link to the
   batch.

## What is saved

For each client email, in the studio:

- **An existing client** at this studio: used as is. Their name, phone and password are not changed.
- **No account at this studio**: a new client account with no password, marked as added by import,
  as the studio's quick-created clients are today. No email is sent.

For each row:

- **A booking**, status `DELIVERED` (the job is finished and its photos were handed over; `COMPLETED`
  would tell the client their files are still being edited), with no calendar time: client name, email
  and phone; `job_title` as its package name; the job date as its date and as when it was completed and
  delivered; `total_price` as its price; `photos_link` as the link to the client's photos; `notes` as a
  studio-only note; and the import batch. Its created date is set to the job date, so lists sorted by
  "newest" or "client since" put it where it belongs, not at the top.
- **Invoices**, only if `total_price` is filled in, of the same kinds a live booking uses (deposit and
  balance), so every existing rule that asks "is this job paid in full?" gives the right answer:
  - `amount_paid` above 0: one **paid** invoice for that amount, with the method and `payment_date` as
    when it was paid (and as its created date).
  - `total_price - amount_paid` above 0: one **unpaid** balance invoice for the rest, due on the import
    date.
  - Both get numbers from a separate past sequence, `PAST-0001`, `PAST-0002`… per studio, and the batch.
- **No** calendar time, project, gallery, call sheet, team assignment, reminder or message.

## Past records in the rest of CineFlow

- **Client account:** past jobs show under My Bookings as delivered, with **View your photos** when there
  is a link, both in the list and on the job's own page (today only the list shows the link, and nothing
  sets it yet). Paid invoices show under Invoices & Receipts. An unpaid balance shows like any other, and
  the client can pay it.
- **Bookings, schedule, dashboard "upcoming":** past jobs are never upcoming. They appear in completed
  and past lists.
- **Finance and the dashboard:** money totals are all-time today, and paid past invoices count in them:
  it is money the studio received. Lists sorted by date ("recent invoices", "client since", "last
  activity") put past records at their real dates, because their created dates are set back as above.
  The dashboard's delivered count includes past jobs.
- **A gallery for a past job:** the owner opens the job and uses the existing "start a project" step,
  then uploads as for any job. For a past job that step is changed in two ways: the project starts as
  **delivered**, not in pre-production, so it never counts as active work; and **no call sheet** is made
  (today one is made for some categories, dated on the shoot day, and the dashboard would list it as
  upcoming). The usual rule for locked photos applies: paid in full means the photos are unlocked; a
  balance still owed keeps them watermarked until it is paid, as for any job. If the job also has a
  photos link, the client sees both.
- **Anywhere a booking needs a calendar time** (reschedule, mark as no-show, the "today" view): past jobs
  are not offered these actions.

## Inviting

- **On a client** (Clients → the client): **Invite to their account**, shown only to the owner, only
  for a client with no password yet.
- **On a batch**: **Invite all from this import (N clients)**, with a confirmation that says how many
  emails will go out. Clients who already have a password or were already invited are skipped.
- Uses the existing invite link (`issueClientInvite`, which only makes the link) with one new email,
  "Your account at <studio> is ready": it says their past bookings and photos are there and links to set
  a password. Today each place that invites writes its own email; this one is shared by the client page
  and invite-all.
- **A client who already has a CineFlow sign-in** (from another studio): setting a password would change
  the one password they use everywhere. They get a different email instead, "Your past bookings at
  <studio> are in your account", linking to sign in with their existing password, and their account here
  is joined to that sign-in.
- **Invite all sends from the open page**, in small groups with a progress bar ("Sent 40 of 312"), as
  CineFlow has no background sender. Closing the page stops it; the rest stay "not invited" and can be
  sent later. Any email that fails is listed with its reason and a **Try again** button.
- The client then sets a password (or signs in) and sees everything above.
- **A client finding the account themselves:** if a past client signs up on the studio's site, books, or
  uses "forgot password" with their email before being invited, CineFlow treats it as today (they are
  emailed a link to set a password). That is a message they asked for, not one the studio sent. It
  counts as being invited for the undo rule.

## Undo

On the batch: **Remove this import**, owner only, with a confirmation naming the counts.

- Allowed while **no client from the batch has been invited or has signed in** and within **7 days** of
  the import. After that, records are removed one by one, as any record is today.
- Removes the batch's bookings and invoices, and the client accounts the batch created that have nothing
  else (no other booking, invoice, proposal or project). Clients who existed before stay.
- Refused (with the reason) if any of the batch's jobs has since had a gallery started or any invoice
  from the batch was paid online.

## Constraints

- Owner-only checks on the server for every step (upload, preview, save, invite, undo), not only hidden
  buttons. Team roles can't be given this, whatever their settings.
- The CSV is untrusted: limits on size and rows, every field length-checked as elsewhere, links checked
  as `https://`, and spreadsheet formulas (cells starting `=`, `+`, `-`, `@`) never written back into
  any export as formulas.
- One database transaction per import.
- Labels on every control, 44px targets on a phone, readable in light and dark, works at 320px wide.
  The preview table is readable on a phone (a list of problems, not a wide table).
- Tests first, as in the rest of the project.

## Calls to check (made by me, not decided by you)

1. **Email required on every row.** Without an email a client can't be invited or sign in. Rows without
   one are a problem to fix, not saved as clients without an account.
2. **Undo limited** to 7 days and before anyone from the batch is invited.
3. **Past invoices numbered `PAST-0001`…**, separate from this year's numbers.
4. **2,000 rows and 2 MB** per file.
5. **Dates `DD/MM/YYYY` or `YYYY-MM-DD`;** `MM/DD/YYYY` (American) is not accepted.
6. **Super-admin keeps access** to the import, as it has every owner power today.
7. **Past jobs are `DELIVERED`**, not `COMPLETED` (which tells the client their files are still being
   edited).
8. **A gallery added to a past job with a balance owed stays locked until it is paid**, as for any job.
   A photos link can't be locked.
9. **A past client signing up or resetting their password themselves** before being invited gets the
   usual email; it isn't blocked.
10. **Invite all sends from the open page** with progress; failures listed with Try again.
11. **Clients with a CineFlow sign-in elsewhere** get a "sign in to see them" email, never a password
    reset.

## Left to the builder

- The fields needed: an import batch (who, when, file name, counts) and a batch mark on clients,
  bookings and invoices; a past-invoice counter on the studio; a studio-only note on bookings if there
  is none. One database migration.
- Exact wording within the meanings above.
- Which existing lists and figures need the "not upcoming / by payment date" rule: find each place that
  reads bookings or invoices by date.
- Where the batch page lives (under Clients is the default).
