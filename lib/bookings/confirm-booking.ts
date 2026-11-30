/**
 * The booking form's one button: create the account (or sign in), then book, then say where to go.
 * The server calls come in as `deps`, so every case can be tested without a browser, and the
 * sign-up rules stay in `registerClient` alone. No server imports: the form imports this.
 */
import { z } from "zod";
import { studioPath } from "@/lib/domain-name";
import { signInErrorMessage } from "@/lib/auth/sign-in-messages";

export type DetailsMode = "signedIn" | "register" | "signIn";
export interface BookingDetails {
  name: string;
  email: string;
  phone: string;
  password: string;
}
export type DetailField = "name" | "email" | "phone" | "password" | "package";

const validEmail = (email: string) => z.string().trim().email().safeParse(email).success;

const PHONE_MESSAGE = "Please enter a valid mobile number.";
const hasPhone = (phone: string | null | undefined) => (phone ?? "").trim().length >= 6;

/**
 * What's missing or wrong, in the form's order, with the same rules and words as `registerClient`.
 * `needsPhone`: signed in to an account that has no phone, so the form asks for one.
 */
export function missingBookingFields(mode: DetailsMode, d: BookingDetails, packageChosen: boolean, needsPhone = false): { field: DetailField; message: string }[] {
  const found: { field: DetailField; message: string }[] = [];
  if (!packageChosen) found.push({ field: "package", message: "Please choose a package." });
  if (mode === "signedIn") {
    if (needsPhone && !hasPhone(d.phone)) found.push({ field: "phone", message: PHONE_MESSAGE });
    return found;
  }
  if (mode === "register" && d.name.trim().length < 2) found.push({ field: "name", message: "Please enter your full name." });
  if (!validEmail(d.email)) found.push({ field: "email", message: "Please enter a valid email address." });
  if (mode === "register" && !hasPhone(d.phone)) found.push({ field: "phone", message: PHONE_MESSAGE });
  if (mode === "signIn") {
    if (!d.password) found.push({ field: "password", message: "Please enter your password." });
  } else if (d.password.length < 8) {
    found.push({ field: "password", message: "Password must be at least 8 characters." });
  } else if (d.password.length > 72) {
    found.push({ field: "password", message: "Password cannot exceed 72 characters." });
  }
  return found;
}

export interface ConfirmDeps {
  register(i: { name: string; email: string; phone: string; password: string }): Promise<
    | { success: true; user: { name: string; email: string; phone?: string | null }; handoffCode?: string }
    | { success: false; error: string; message: string }
  >;
  login(email: string, password: string): Promise<{
    success: boolean;
    error?: string;
    user?: { name: string; email: string; phone?: string | null; role: string };
    handoffCode?: string;
  }>;
  logout(): Promise<unknown>;
  /** Joins this studio with the CineFlow sign-in just made (it had no account here yet). */
  join(): Promise<{ success: true; name: string; handoffCode?: string } | { success: false; message: string }>;
  /** The signed-in client's own details, read after signing in. */
  contact(): Promise<{ name: string; email: string; phone: string } | null>;
  book(i: { clientName: string; clientEmail: string; clientPhone: string }): Promise<
    | { success: true; bookingId: string; trackingCode: string; invoiceId?: string; status?: string; paymentUrl?: string }
    | { success: false; error?: string }
  >;
}

export type ConfirmResult =
  | { kind: "error"; message: string }
  | { kind: "signIn"; email: string; message: string }
  | { kind: "needPhone"; message: string; handoffCode?: string }
  | { kind: "bookingFailed"; message: string; signedIn: boolean; handoffCode?: string }
  | { kind: "redirect"; url: string }
  | { kind: "handoff"; code: string; path: string }
  | { kind: "confirmed"; trackingCode: string; paid: boolean; invoiceId: string | null; passwordLinkSent: boolean; signedInNow: boolean };

/**
 * `createClientBooking`'s answer, as `ConfirmDeps.book` gives it: a refusal's words rather than its
 * code (BOOKINGS_CLOSED comes with a message), and no booking without its reference.
 */
export function toBookResult(res: {
  success: boolean;
  bookingId?: string;
  trackingCode?: string;
  invoiceId?: string;
  status?: string;
  paymentUrl?: string;
  error?: string;
  message?: string;
}): Awaited<ReturnType<ConfirmDeps["book"]>> {
  if (res.success && res.bookingId && res.trackingCode) {
    return { success: true, bookingId: res.bookingId, trackingCode: res.trackingCode, invoiceId: res.invoiceId, status: res.status, paymentUrl: res.paymentUrl };
  }
  return { success: false, error: res.success ? undefined : res.message || res.error };
}

/** A code-carrying result, with the code only when there is one. */
const withCode = <T extends object>(result: T, code: string | undefined): T & { handoffCode?: string } => (code ? { ...result, handoffCode: code } : result);

export async function confirmBooking(
  deps: ConfirmDeps,
  input: {
    mode: DetailsMode;
    details: BookingDetails;
    account: { name: string; email: string; phone: string } | null;
    paymentMethod: "CARD" | "QR_CODE" | "CASH";
    tenantSlug: string;
    /** A carry-over code from an earlier confirm whose booking didn't go through. */
    handoffCode?: string;
  },
): Promise<ConfirmResult> {
  const { details: d } = input;
  let who = { clientName: d.name.trim(), clientEmail: d.email.trim(), clientPhone: d.phone.trim() };
  let handoffCode: string | undefined = input.handoffCode;
  let signedIn = true;
  let signedInNow = false;
  let passwordLinkSent = false;

  if (input.mode === "signedIn" && input.account) {
    const phone = hasPhone(input.account.phone) ? input.account.phone : d.phone.trim();
    who = { clientName: input.account.name, clientEmail: input.account.email, clientPhone: phone };
  } else if (input.mode === "signIn") {
    const res = await deps.login(d.email.trim(), d.password);
    let fallback = { name: res.user?.name ?? "", email: res.user?.email ?? d.email.trim() };
    if (res.success && res.user) {
      if (res.user.role !== "CLIENT") {
        await deps.logout();
        return { kind: "error", message: "That is a studio staff account. Please use Studio Login instead." };
      }
      handoffCode = res.handoffCode ?? handoffCode;
    } else if (res.error === "NO_ACCOUNT_HERE") {
      // The password is right, for a CineFlow sign-in with no account at this studio yet: join it,
      // as the sign-in panel's "Continue as a client of this studio" does.
      const joined = await deps.join();
      if (!joined.success) return { kind: "error", message: joined.message };
      fallback = { name: joined.name, email: d.email.trim() };
      handoffCode = joined.handoffCode ?? handoffCode;
    } else {
      return { kind: "error", message: signInErrorMessage(res.error) };
    }
    signedInNow = true;
    const contact = (await deps.contact()) ?? { ...fallback, phone: "" };
    if (!hasPhone(contact.phone)) return withCode({ kind: "needPhone" as const, message: "Add a mobile number so the studio can reach you, then confirm." }, handoffCode);
    who = { clientName: contact.name, clientEmail: contact.email, clientPhone: contact.phone };
  } else {
    const res = await deps.register({ name: d.name.trim(), email: d.email.trim(), phone: d.phone.trim(), password: d.password });
    if (res.success) {
      handoffCode = res.handoffCode ?? handoffCode;
      signedInNow = true;
    } else if (res.error === "EMAIL_EXISTS") {
      return { kind: "signIn", email: d.email.trim(), message: "You already have an account with this email. Enter its password to book." };
    } else if (res.error === "CHECK_EMAIL") {
      // The account exists without a password; its owner was just emailed a link to set one. The
      // booking still goes under that account (the 2026-11-19 decision), and gives no access to it.
      signedIn = false;
      passwordLinkSent = true;
    } else {
      return { kind: "error", message: res.message };
    }
  }

  const booked = await deps.book(who);
  if (!booked.success) {
    return withCode({ kind: "bookingFailed" as const, message: booked.error || "We couldn't make the booking. Please try again.", signedIn }, handoffCode);
  }

  if (handoffCode) {
    // The page reloads to carry the sign-in over; land on this site's own page for the booking.
    const path =
      booked.invoiceId && input.paymentMethod !== "CASH"
        ? studioPath(input.tenantSlug, `/checkout?invoiceId=${booked.invoiceId}`)
        : studioPath(input.tenantSlug, `/account/bookings/${booked.bookingId}`);
    return { kind: "handoff", code: handoffCode, path };
  }
  if (booked.paymentUrl) return { kind: "redirect", url: booked.paymentUrl };
  return {
    kind: "confirmed",
    trackingCode: booked.trackingCode,
    paid: booked.status === "PAID",
    invoiceId: booked.invoiceId ?? null,
    passwordLinkSent,
    signedInNow,
  };
}
