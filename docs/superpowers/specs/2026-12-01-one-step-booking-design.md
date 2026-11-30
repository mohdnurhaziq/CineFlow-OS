# One-step booking with an account: design

**Date:** 2026-12-01
**Status:** Draft, for the product's maker to approve
**Size:** a small change to one screen, the studio website's "Book your session" form.

## Why

Clients should book fast, and every client should have an account: it is where they will find their
photos, follow their project and book again. Today a visitor who isn't signed in sees "Create account
& continue" first, with the package, notes, payment and a disabled "Confirm booking" below it, so the
form reads as two forms. The chosen time is held for only 10 minutes.

The client persona ([personas](../../ux-discovery/personas.md)) assumes mixed comfort online and
mostly phone use. Those are assumptions, not research.

## Goals

- One form and one button: the visitor chooses a package, gives their details with a password, picks
  how to pay and presses **Confirm booking**. That creates the account and the booking.
- Every booking made from this form ends with the client signed in to their own account.
- A returning client signs in within the same form and books, without leaving it.
- Nothing typed or chosen is lost along the way, including on a studio's own web address.

## Not in this change

- Booking with no password (option A). Decided against: the maker wants clients signed in from the
  start.
- "Continue with Google" in the booking form. It leaves the page while the time is held for 10
  minutes; the form already leaves it out by design, and it stays out.
- The time picker on the booking page (critique item C1), the payment pages, and the team's "book for
  a customer" form.
- Account creation anywhere else: the sign-in and register pages and invites keep their current form.

## Approaches

1. **Reuse the existing steps (chosen).** The button calls the existing account creation, then the
   existing booking. Sign-up rules (limits, emails that already have an account, the studio-domain
   sign-in carry-over) stay in one place. Cost: if the time is taken in the seconds between the two,
   the account exists without the booking; the client is signed in and picks another time.
2. **One new combined server step.** Both or neither, but sign-up security rules would be copied into
   a second place and could drift apart.

## The form

Signed out, top to bottom:

1. **Your package**: as today. With one package on offer it is chosen already.
2. **Your details**: full name, email, mobile number (WhatsApp), password, with one line saying the
   password is for seeing their booking, photos and invoices later. A link, "Already a client? Sign
   in", swaps these for email and password.
3. **Payment**: Card, QR transfer or Cash at studio; then "Notes for the studio (optional)".
4. **Footer**, always in view: the deposit due now and **Confirm booking**.

Signed in: step 2 is "Booking as [name], [email] · Not you?", as today.

**Confirm booking** is always pressable. Anything missing is named next to its field, and the first
one is brought into view and focused.

## What happens on Confirm booking

1. **Signed out, new email:** create the account; then book under it; then carry on as today (card:
   the payment page; QR or cash: the confirmation with what to do next).
2. **"Already a client? Sign in":** sign in; then book.
3. **The email already has an account with a password** (`EMAIL_EXISTS`): nothing is booked. The form
   switches to signing in with the email filled in, and says so: "You already have an account with
   this email. Enter its password to book."
4. **The email has an account with no password yet** (`CHECK_EMAIL`: booked before, or added by the
   studio): they have just been emailed a link to set one. Book anyway under that account, as the
   2026-11-19 decision on bookings without a sign-in allows, and say on the confirmation: "We've
   emailed you a link to set your password, so you can see your booking and photos." *(my call: the
   alternative stops them booking until they find the email, while the time hold runs out)*
5. **Account created, booking fails** (time taken or held by someone else, bookings closed): keep the
   form open, now showing "Booking as …", with the error and their choices kept, so they can choose
   another time without typing again.
6. **A studio's own web address:** signing in there normally reloads the page to carry the sign-in
   over. That carry-over waits until the booking is saved, then goes to where the client would go
   next. If it can't go straight to a card payment page, it goes to the booking confirmation with the
   payment link. *(builder: check what `handoffNavigate` can return to)*

## Constraints

- No change to how the server books, holds times or takes payments, or to sign-up rules.
- Labels on every field (the critique found unlabelled fields elsewhere), 44px controls on a phone,
  readable in light and dark.
- Must work at 320px wide.

## Left to the builder

- Splitting `ClientAuthPanel`'s form so the booking form can use its fields and calls without its
  tabs, or a small booking-only details section that calls `registerClient` and
  `loginWithCredentials` directly. Whichever keeps one copy of the sign-up rules.
- Exact wording of messages, within the meanings above.
- Tests first: each case in "What happens on Confirm booking", the form's order, and that the
  password line is there; then a browser check signed out, signed in, on a phone and in both themes.
