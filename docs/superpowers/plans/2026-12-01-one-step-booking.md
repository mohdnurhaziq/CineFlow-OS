# One-step booking with an account: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** On the studio website's "Book your session" form, one **Confirm booking** button creates the client's account (or signs them in) and makes the booking, with nothing typed lost.

**Architecture:** A pure, framework-free function `confirmBooking` in `lib/bookings/confirm-booking.ts` runs the steps (account, then booking, then where to go next) through injected calls, so every case is tested without a browser. The booking form calls it with the real server actions (`registerClient`, `loginWithCredentials`, `createClientBooking`) and only renders its result. Sign-up rules stay in `registerClient`; nothing about them is copied.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript, Tailwind 4, the repo's e2e harness (`tests/e2e`, `TestHarness`, `renderToStaticMarkup` via `asPage`).

**Spec:** `docs/superpowers/specs/2026-12-01-one-step-booking-design.md`

## Global Constraints

- No change to how the server books, holds times or takes payments, or to sign-up rules (`lib/actions/client-auth.ts`, `lib/actions/booking.ts`, `lib/actions/checkout.ts` untouched).
- No "Continue with Google" in the booking form.
- The sign-in, register, invite and checkout pages keep `ClientAuthPanel` as it is.
- Every field has a visible label tied to it; controls are at least 44px tall below 640px; readable in light and dark; works at 320px wide.
- Field rules match `registerClient`: name 2+ characters, a valid email, phone 6+ characters, password 8 to 72 characters.

## Review Focus

- **The time is taken between account and booking:** the form stays open, signed in, with package, payment and notes kept, and says to choose another time. (Task 1 `T56-FLOW-05`; Task 2 browser check.)
- **Email already has a password** (`EMAIL_EXISTS`): nothing booked; form switches to sign-in with the email filled. (Task 1 `T56-FLOW-03`.)
- **Email has an account with no password yet** (`CHECK_EMAIL`): booked anyway; the confirmation says a set-password link was emailed. (Task 1 `T56-FLOW-04`.)
- **A studio's own web address** (a `handoffCode` comes back): the reload waits for the booking, then goes to a page on this site that shows it. (Task 1 `T56-NEXT-01`.)
- **Pressing Confirm twice, or with a field missing:** one request at a time; missing fields named next to the field, the first focused. (Task 1 `T56-MISSING-01`; Task 2 `T56-FORM-02` and browser check.)

---

### Task 1: The booking steps, as one tested function

**Files:**
- Create: `lib/bookings/confirm-booking.ts`
- Create: `lib/auth/sign-in-messages.ts`
- Modify: `components/auth/client-auth-panel.tsx` (use `signInErrorMessage` instead of its inline mapping, no behaviour change)
- Test: `tests/e2e/tier56-one-step-booking.test.ts` (new), registered in `tests/e2e/runner.ts` after Tier 55

**Interfaces:**
- Produces, in `lib/auth/sign-in-messages.ts`:
  `signInErrorMessage(error: string | undefined): string` with the exact texts now inline in `ClientAuthPanel`: `RATE_LIMITED` → "Too many attempts. Please wait a few minutes and try again.", `TENANT_MISMATCH` → "This account belongs to a different studio.", `INVALID_CREDENTIALS` → "Invalid email or password.", `ACCOUNT_REMOVED` → "This account was removed by the studio.", anything else → "Sign-in is temporarily unavailable. Please retry."
- Produces, in `lib/bookings/confirm-booking.ts` (no `"use server"`, no server imports, so the form can import it):

```ts
export type DetailsMode = "signedIn" | "register" | "signIn";
export interface BookingDetails { name: string; email: string; phone: string; password: string }
export type DetailField = "name" | "email" | "phone" | "password" | "package";
export function missingBookingFields(mode: DetailsMode, d: BookingDetails, packageChosen: boolean): { field: DetailField; message: string }[];

export interface ConfirmDeps {
  register(i: { name: string; email: string; phone: string; password: string }): Promise<
    { success: true; user: { name: string; email: string; phone?: string | null }; handoffCode?: string } | { success: false; error: string; message: string }>;
  login(email: string, password: string): Promise<
    { success: boolean; error?: string; user?: { name: string; email: string; phone?: string | null; role: string }; handoffCode?: string }>;
  logout(): Promise<unknown>;
  book(i: { clientName: string; clientEmail: string; clientPhone: string }): Promise<
    { success: true; bookingId: string; trackingCode: string; invoiceId?: string; status?: string; paymentUrl?: string } | { success: false; error?: string }>;
}
export type ConfirmResult =
  | { kind: "error"; message: string }
  | { kind: "signIn"; email: string; message: string }
  | { kind: "bookingFailed"; message: string; signedIn: boolean }
  | { kind: "redirect"; url: string }
  | { kind: "handoff"; code: string; path: string }
  | { kind: "confirmed"; trackingCode: string; paid: boolean; invoiceId: string | null; passwordLinkSent: boolean };
export function confirmBooking(deps: ConfirmDeps, input: {
  mode: DetailsMode; details: BookingDetails; account: { name: string; email: string; phone: string } | null;
  paymentMethod: "CARD" | "QR_CODE" | "CASH"; tenantSlug: string;
}): Promise<ConfirmResult>;
```

- Consumed by Task 2.

- [ ] **Step 1: Write the failing tests** in `tests/e2e/tier56-one-step-booking.test.ts`, `export async function runTier56OneStepBookingTests(harness: TestHarness)`, suite `"Tier 56", "One-step booking"`. Use fake `ConfirmDeps` that record calls in order (`calls: string[]`).
  - `T56-MISSING-01`: `missingBookingFields("register", {name:"",email:"x",phone:"1",password:"short"}, false)` returns, in this order, fields `package`, `name`, `email`, `phone`, `password`, each with the `registerClient` message ("Please enter your full name.", "Please enter a valid email address.", "Please enter a valid mobile number.", "Password must be at least 8 characters.") and "Please choose a package." for `package`. Mode `"signIn"` checks only email and password (password: "Please enter your password." when empty). Mode `"signedIn"` checks only `package`. A complete `"register"` set returns `[]`.
  - `T56-FLOW-01` (new email, card, own site): register succeeds without `handoffCode`, book returns `paymentUrl` → result `{kind:"redirect", url: paymentUrl}`; calls `["register","book"]`; book receives the typed name, email and phone.
  - `T56-FLOW-02` (sign-in mode, QR): login succeeds, role `CLIENT` → book with the account's name, email and phone; `status: "PENDING"` → `{kind:"confirmed", paid:false, invoiceId, trackingCode, passwordLinkSent:false}`. Login with role `STUDIO_OWNER` → `logout` called, `{kind:"error", message:"That is a studio staff account. Please use Studio Login instead."}`, no `book`. Login `INVALID_CREDENTIALS` → `{kind:"error", message:"Invalid email or password."}`.
  - `T56-FLOW-03` (`EMAIL_EXISTS`): `{kind:"signIn", email:<typed>, message:"You already have an account with this email. Enter its password to book."}`; calls `["register"]`.
  - `T56-FLOW-04` (`CHECK_EMAIL`): book is still called with the typed details; result `confirmed` with `passwordLinkSent: true`. If that booking fails → `{kind:"bookingFailed", signedIn:false}`.
  - `T56-FLOW-05` (account created, booking fails with `error:"This slot was just taken"`): `{kind:"bookingFailed", message:"This slot was just taken", signedIn:true}`. Register `INVALID_INPUT` → `{kind:"error", message:<its message>}`, no `book`.
  - `T56-FLOW-06` (already signed in): mode `"signedIn"` with `account` → no register or login; book receives the account's details.
  - `T56-NEXT-01` (a `handoffCode` came back from register or login): book succeeds → `{kind:"handoff", code, path}` where path is `/lumina-cine/checkout?invoiceId=<id>` for `CARD` and `QR_CODE`, and `/lumina-cine/account/bookings/<bookingId>` for `CASH` (paths from `studioPath(tenantSlug, …)`); never the gateway `paymentUrl`. Without `invoiceId`, `/lumina-cine/account/bookings/<bookingId>`.
  - `T56-MSG-01`: `signInErrorMessage` returns the five texts above; `ClientAuthPanel` source contains `signInErrorMessage(` and no longer contains `"Invalid email or password."`.

- [ ] **Step 2: Run to verify they fail**
  Run: `DATABASE_URL=file:./test.db npx tsx --import ./tests/e2e/mocks/register.mjs tests/e2e/.t56-only.ts` (a throwaway runner like `.t55-only.ts`, deleted after)
  Expected: FAIL, "Cannot find package '@/lib'" for the missing modules.

- [ ] **Step 3: Implement** `signInErrorMessage`, `missingBookingFields` and `confirmBooking` with the signatures above. In `confirmBooking`, the success after booking: `paymentUrl` and no `handoffCode` → `redirect`; any `handoffCode` → `handoff` (rule in `T56-NEXT-01`); otherwise `confirmed`, `paid` = `status === "PAID"`. Then use `signInErrorMessage` in `ClientAuthPanel`.

- [ ] **Step 4: Run to verify they pass**, then `npx tsc --noEmit`. Expected: all Tier 56 checks pass; no type errors.

- [ ] **Step 5: Commit**
```bash
git add lib/bookings/confirm-booking.ts lib/auth/sign-in-messages.ts components/auth/client-auth-panel.tsx tests/e2e/tier56-one-step-booking.test.ts tests/e2e/runner.ts
git commit -m "feat(booking): one tested function for account, then booking, then where to go"
```

### Task 2: The form

**Files:**
- Create: `components/booking/booking-details-section.tsx`
- Modify: `components/booking/booking-intake-modal.tsx`
- Modify: `components/auth/client-auth-panel.tsx` (export its `Field` as `AuthField`, unchanged)
- Test: `tests/e2e/tier56-one-step-booking.test.ts`

**Interfaces:**
- Consumes: `confirmBooking`, `missingBookingFields`, `DetailsMode`, `BookingDetails`, `DetailField` from Task 1; `registerClient` (`lib/actions/client-auth.ts`), `loginWithCredentials` and `logoutAction` (`lib/auth/session.ts`), `createClientBooking` (`lib/actions/booking.ts`), `handoffNavigate` (`lib/auth/handoff-client.ts`).
- Produces: `BookingDetailsSection({ mode, onModeChange, details, onChange, errors, account, onNotYou }: {...})` rendering, when signed out, labelled fields Full name, Email address, Mobile number (WhatsApp), Password (register) or Email address, Password (sign in), the line "Your password lets you see your booking, photos and invoices later." (register only), and a link-styled button "Already a client? Sign in" / "New here? Create an account". Signed in: "Booking as", name, email, "Not you?".

- [ ] **Step 1: Write the failing tests** (render with `asPage` and `renderToStaticMarkup`, a slot, two packages and `clientAccount` null or set):
  - `T56-FORM-01` (signed out): headings appear in order "Your package", "Your details", "Payment"; "Notes for the studio (optional)" after "Payment"; the password line is present; no "Create account & continue", no "Continue with Google", no `role="tablist"`; every `<input>`/`<textarea>` has an `id` that a `<label for>` points to; one `<button>` whose text is "Confirm booking", not `disabled`.
  - `T56-FORM-02` (signed out): "Deposit due now" and "Confirm booking" sit in the footer element outside the scrolling area (`data-booking-footer` on its wrapper, after the scroll container in the markup).
  - `T56-FORM-03` (signed in): "Booking as", the account's name and "Not you?"; no password field.

- [ ] **Step 2: Run to verify they fail.** Expected: FAIL on the new headings and the missing password line.

- [ ] **Step 3: Build `BookingDetailsSection`**, reusing `AuthField` for each field and showing each `errors[field]` message under its field (`aria-invalid`, `aria-describedby`).

- [ ] **Step 4: Rework `BookingIntakeModal`**: remove `ClientAuthPanel`; order the body Package (heading "Your package"; `PackagePicker` with `label="Your package"`), Your details, Payment (heading "Payment"), Notes; move "Deposit due now" and **Confirm booking** into a `shrink-0` footer after the scroll area. On press: run `missingBookingFields`; if any, show them and focus the first field (its `id`), stop. Otherwise call `confirmBooking` with the real actions (`register` → `registerClient({ tenantSlug, …, next: current path })`, `login` → `loginWithCredentials(email, password, tenantSlug)`, `book` → `createClientBooking` with the existing payload fields) inside `startTransition`, button disabled while pending. Act on the result: `error` → message above the button; `signIn` → mode `"signIn"`, email kept, message shown; `bookingFailed` with `signedIn` → `router.refresh()` so it shows "Booking as …", keep package, payment and notes, show the message with "Choose another time on the calendar."; `redirect` → `window.location.assign(url)`; `handoff` → `handoffNavigate(code, path)`; `confirmed` → the existing confirmation view, adding "We've emailed you a link to set your password, so you can see your booking and photos." when `passwordLinkSent`.

- [ ] **Step 5: Run Tier 56 and the full suite.** `pnpm test:e2e`, `npx tsc --noEmit`. Expected: all pass.

- [ ] **Step 6: Browser check** after `docker compose up -d --build app`: signed out at 390px and 1280px, dark and light: the order, a press with empty fields (messages next to fields, first focused), a new email with Cash (confirmation), the demo client's email with a wrong then right password via the sign-in switch, an email that already exists (switch to sign-in), and a time taken by a second browser between account and booking (form stays open, signed in, choices kept). No sideways scroll at 320px; controls 44px below 640px; no page errors.

- [ ] **Step 7: Commit**
```bash
git add components/booking/booking-details-section.tsx components/booking/booking-intake-modal.tsx components/auth/client-auth-panel.tsx tests/e2e/tier56-one-step-booking.test.ts docs/superpowers/specs/2026-12-01-one-step-booking-design.md docs/superpowers/plans/2026-12-01-one-step-booking.md
git commit -m "feat(booking): one form and one button create the account and the booking"
```
