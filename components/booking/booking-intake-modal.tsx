"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { X, CheckCircle2, Loader2, Calendar } from "lucide-react";
import { toast } from "sonner";
import * as Dialog from "@radix-ui/react-dialog";
import { createClientBooking } from "@/lib/actions/booking";
import { signedInClientContact } from "@/lib/actions/booking-contact";
import { registerClient } from "@/lib/actions/client-auth";
import { loginWithCredentials, logoutAction } from "@/lib/auth/session";
import { handoffNavigate } from "@/lib/auth/handoff-client";
import { confirmBooking, missingBookingFields, toBookResult, type BookingDetails, type DetailField } from "@/lib/bookings/confirm-booking";
import { continueAsClient } from "@/lib/actions/one-login";
import { formatSlotDate } from "@/lib/slot-time";
import { PackagePicker, packagesFor, type BookingPackageOption } from "./package-picker";
import { BookingDetailsSection, detailFieldId } from "./booking-details-section";
import { studioPath } from "@/lib/domain-name";
import { formatMoney } from "@/lib/money";

interface BookingIntakeContentProps {
  onClose: () => void;
  tenantId: string;
  tenantSlug: string;
  currency: string;
  slot: {
    id: string;
    startTime: string;
    endTime: string;
    date: Date | string;
    price: number;
    depositRequired: number;
    category: string;
  };
  sessionId: string;
  brandColor?: string | null;
  /** Signed-in client for this studio, if any. Bookings are made under this account. */
  clientAccount?: { name: string; email: string; phone: string } | null;
  /** The studio's service packages; those matching the slot's category are offered. */
  packages?: BookingPackageOption[];
  /** Display name of the slot's category (the slot only carries its slug). */
  categoryName?: string;
  /** Package pre-selected from the showcase ("Book this package"). */
  initialPackageId?: string;
  onBookingConfirmed: (trackingCode: string) => void;
  /** What has been typed and chosen, kept while the form is closed. */
  draft: BookingDraft;
}

interface BookingIntakeModalProps extends Omit<BookingIntakeContentProps, "slot" | "draft"> {
  isOpen: boolean;
  slot: BookingIntakeContentProps["slot"] | null;
}

/** What the client has typed and chosen. Kept here, so closing the form to pick another time loses none of it. */
export interface BookingDraft {
  details: BookingDetails;
  setDetails: (next: BookingDetails | ((d: BookingDetails) => BookingDetails)) => void;
  entryMode: "register" | "signIn";
  setEntryMode: (mode: "register" | "signIn") => void;
  creativeBrief: string;
  setCreativeBrief: (brief: string) => void;
  paymentMethod: "CARD" | "QR_CODE" | "CASH";
  setPaymentMethod: (method: "CARD" | "QR_CODE" | "CASH") => void;
  packageId: string | null;
  setPackageId: (id: string | null) => void;
  /** A sign-in carry-over code from a confirm whose booking didn't go through; used by the next one. */
  pendingHandoff: string | undefined;
  setPendingHandoff: (code: string | undefined) => void;
}

export function BookingIntakeModal({ isOpen, slot, ...rest }: BookingIntakeModalProps) {
  // This part stays mounted while the form is closed (it renders nothing then), so the draft survives.
  const [details, setDetails] = useState<BookingDetails>(EMPTY);
  const [entryMode, setEntryMode] = useState<"register" | "signIn">("register");
  const [creativeBrief, setCreativeBrief] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"CARD" | "QR_CODE" | "CASH">("CARD");
  const [packageId, setPackageId] = useState<string | null>(rest.initialPackageId ?? null);
  const [pendingHandoff, setPendingHandoff] = useState<string | undefined>(undefined);
  const draft: BookingDraft = {
    details, setDetails, entryMode, setEntryMode, creativeBrief, setCreativeBrief,
    paymentMethod, setPaymentMethod, packageId, setPackageId, pendingHandoff, setPendingHandoff,
  };

  if (!isOpen || !slot) return null;
  return (
    <Dialog.Root open onOpenChange={(open) => !open && rest.onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-scrim/90 backdrop-blur-md animate-fadeIn" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed left-1/2 top-1/2 z-50 -translate-x-1/2 -translate-y-1/2 w-[calc(100%-2rem)] max-w-lg max-h-[calc(100dvh-2rem)] sm:max-h-[calc(100dvh-3rem)] rounded-2xl border border-line bg-panel overflow-hidden shadow-2xl flex flex-col focus:outline-none"
        >
          <BookingIntakeContent {...rest} slot={slot} draft={draft} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

const EMPTY: BookingDetails = { name: "", email: "", phone: "", password: "" };

/**
 * The booking form inside its dialog: package, your details, payment and notes, with the deposit and
 * one Confirm booking button always in view. Confirming makes the account (or signs in) and books.
 */
export function BookingIntakeContent({
  onClose,
  tenantId,
  tenantSlug,
  currency,
  slot,
  sessionId,
  clientAccount = null,
  packages = [],
  categoryName,
  onBookingConfirmed,
  draft,
}: BookingIntakeContentProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const { details, setDetails, entryMode, setEntryMode, creativeBrief, setCreativeBrief, paymentMethod, setPaymentMethod, packageId, setPackageId } = draft;

  const [errors, setErrors] = useState<Partial<Record<DetailField, string>>>({});
  const [message, setMessage] = useState<{ text: string; tone: "error" | "note" } | null>(null);
  // The browser is on its way to another page: Confirm stays off.
  const [leaving, setLeaving] = useState(false);

  // The confirmation belongs to this opening of the form: a new time never shows the last one.
  const [confirmedCode, setConfirmedCode] = useState<string | null>(null);
  const [depositPaid, setDepositPaid] = useState(false);
  const [confirmedInvoiceId, setConfirmedInvoiceId] = useState<string | null>(null);
  const [passwordLinkSent, setPasswordLinkSent] = useState(false);

  const mode = clientAccount ? "signedIn" : entryMode;
  const needsPhone = Boolean(clientAccount) && (clientAccount?.phone ?? "").trim().length < 6;

  const offered = packagesFor(packages, slot.category);
  // With a single package on offer there is nothing to choose; select it.
  const chosen = offered.find((p) => p.id === packageId) ?? (offered.length === 1 ? offered[0] : null);
  const needsPackage = offered.length > 0;
  const depositDue = chosen ? chosen.depositPrice : needsPackage ? null : slot.depositRequired;

  const slotDateStr = formatSlotDate(slot.date, { weekday: "short", day: "numeric", month: "short", year: "numeric" });

  /** Brings a field into view and puts the cursor in it. */
  const focusField = (field: DetailField) => {
    const el =
      field === "package"
        ? document.querySelector<HTMLInputElement>('input[name="booking-package"]')
        : document.getElementById(detailFieldId(field));
    el?.scrollIntoView({ block: "center" });
    el?.focus({ preventScroll: true });
  };

  const handleConfirm = () => {
    const missing = missingBookingFields(mode, details, !needsPackage || Boolean(chosen), needsPhone);
    setMessage(null);
    if (missing.length > 0) {
      setErrors(Object.fromEntries(missing.map((m) => [m.field, m.message])));
      focusField(missing[0]!.field);
      return;
    }
    setErrors({});

    startTransition(async () => {
      const result = await confirmBooking(
        {
          register: (i) =>
            registerClient({ tenantSlug, ...i, next: `${window.location.pathname}${window.location.search}` }),
          login: (email, password) => loginWithCredentials(email, password, tenantSlug),
          logout: () => logoutAction(),
          join: () => continueAsClient(tenantSlug),
          contact: () => signedInClientContact(tenantId),
          book: async (who) =>
            toBookResult(
              await createClientBooking({
                tenantId,
                slotId: slot.id,
                sessionId,
                ...who,
                creativeBrief: creativeBrief.trim() || undefined,
                serviceTier: "STANDARD",
                discipline: "PHOTOGRAPHY",
                category: slot.category,
                paymentMethod,
                packageId: chosen?.id,
              }),
            ),
        },
        { mode, details, account: clientAccount, paymentMethod, tenantSlug, handoffCode: draft.pendingHandoff },
      );

      switch (result.kind) {
        case "error":
          setMessage({ text: result.message, tone: "error" });
          return;
        case "signIn":
          setEntryMode("signIn");
          setDetails((d) => ({ ...d, email: result.email, password: "" }));
          setMessage({ text: result.message, tone: "note" });
          return;
        case "needPhone":
          if (result.handoffCode) draft.setPendingHandoff(result.handoffCode); // carried over once booked
          router.refresh(); // now signed in: the form shows who they book as, and asks for a phone
          setErrors({ phone: "Please enter a valid mobile number." });
          setMessage({ text: result.message, tone: "note" });
          return;
        case "bookingFailed":
          if (result.handoffCode) draft.setPendingHandoff(result.handoffCode); // carried over once booked
          if (result.signedIn) router.refresh(); // their account was made: show "Booking as"
          // The server's message already says what to do ("…select a time again").
          setMessage({ text: result.message, tone: "error" });
          return;
        case "redirect":
          setLeaving(true);
          window.location.assign(result.url); // card payments are completed on the gateway's page
          return;
        case "handoff":
          setLeaving(true);
          handoffNavigate(result.code, result.path);
          return;
        case "confirmed":
          if (result.signedInNow) router.refresh(); // signed up or in just now: the page should show it
          draft.setPendingHandoff(undefined);
          setCreativeBrief(""); // the notes were for this booking
          setDepositPaid(result.paid);
          setConfirmedInvoiceId(result.invoiceId);
          setPasswordLinkSent(result.passwordLinkSent);
          setConfirmedCode(result.trackingCode);
          onBookingConfirmed(result.trackingCode);
          toast.success(
            result.paid
              ? "Booking confirmed! Your slot is officially locked."
              : "Booking received! The studio will confirm it once your payment is verified."
          );
      }
    });
  };

  return (
    <>
      {/* Top Header */}
      <div className="shrink-0 px-6 py-4 border-b border-line flex items-center justify-between bg-panel">
        <div className="space-y-0.5">
          <span className="text-[11px] font-mono uppercase tracking-wider text-ink-amber-400">
            {categoryName ?? slot.category} · {slotDateStr} · {slot.startTime}
          </span>
          <Dialog.Title className="text-base font-bold text-ink tracking-tight">Book your session</Dialog.Title>
        </div>

        <Dialog.Close
          aria-label="Close"
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-line-strong hover:bg-control text-ink-muted hover:text-ink transition-colors sm:min-h-0 sm:min-w-0 sm:p-1.5"
        >
          <X className="size-4" aria-hidden="true" />
        </Dialog.Close>
      </div>

      {confirmedCode ? (
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
          <div className="p-8 text-center space-y-6">
            <div className="size-16 rounded-full bg-emerald-500/20 border border-emerald-500 text-ink-emerald-400 flex items-center justify-center mx-auto animate-bounce">
              <CheckCircle2 className="size-8" />
            </div>

            <div className="space-y-2">
              <h4 className="text-xl font-bold text-ink tracking-tight">{depositPaid ? "Booking confirmed!" : "Booking received"}</h4>
              <p className="text-xs text-ink-muted max-w-sm mx-auto">
                {depositPaid
                  ? "Your session is booked. We've emailed you the details."
                  : paymentMethod === "QR_CODE"
                    ? "Your slot is held for 24 hours. Transfer the deposit, then upload the payment slip so the studio can confirm your booking. Without a slip, the slot is released after 24 hours."
                    : "Your slot is held for 24 hours. Pay the deposit at the studio counter so they can confirm your booking. Unpaid, the slot is released after 24 hours."}
              </p>
              {passwordLinkSent && (
                <p className="text-xs text-ink-mid max-w-sm mx-auto">
                  We&apos;ve emailed you a link to set your password, so you can see your booking and photos.
                </p>
              )}
            </div>

            <div className="p-4 rounded-xl border border-line bg-raised/60 font-mono text-xs space-y-1.5">
              <div className="text-ink-muted uppercase text-[11px]">Booking reference</div>
              <div className="text-base font-black text-ink-amber-400 tracking-wider">{confirmedCode}</div>
              <div className="text-[11px] text-ink-muted pt-2 border-t border-line">
                {slotDateStr} • {slot.startTime} – {slot.endTime}
              </div>
            </div>

            {!depositPaid && (
              <a
                href={
                  paymentMethod === "QR_CODE" && confirmedInvoiceId
                    ? studioPath(tenantSlug, `/checkout?invoiceId=${confirmedInvoiceId}`)
                    : studioPath(tenantSlug, "/account")
                }
                className="block w-full py-3 rounded-lg bg-amber-500 text-on-accent font-bold text-xs uppercase tracking-wider hover:bg-amber-400 text-center"
              >
                {paymentMethod === "QR_CODE" ? "Upload Payment Slip" : "Go to My Account"}
              </a>
            )}
            <button
              onClick={onClose}
              className={`w-full py-3 rounded-lg font-bold text-xs uppercase tracking-wider ${
                depositPaid ? "bg-amber-500 text-on-accent hover:bg-amber-400" : "border border-line-strong text-ink-mid hover:bg-control"
              }`}
            >
              Return to Calendar
            </button>
          </div>
        </div>
      ) : (
        <>
          <div data-booking-scroll className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
            <div className="p-6 space-y-6">
              <div>
                <PackagePicker packages={offered} value={chosen?.id ?? null} onChange={setPackageId} currency={currency} label="Your package" />
                {errors.package && <p className="mt-1 text-[11px] text-ink-red-400">{errors.package}</p>}
              </div>

              <BookingDetailsSection
                mode={mode}
                onModeChange={(next) => {
                  setEntryMode(next);
                  setErrors({});
                  setMessage(null);
                }}
                details={details}
                onChange={setDetails}
                errors={errors}
                account={clientAccount}
                needsPhone={needsPhone}
                onNotYou={async () => {
                  await logoutAction();
                  setEntryMode("register");
                  setDetails(EMPTY);
                  router.refresh();
                }}
              />

              <div className="space-y-1.5">
                <span id="booking-payment-label" className="block text-xs font-semibold uppercase tracking-wider text-ink-mid">
                  Payment
                </span>
                <div role="group" aria-labelledby="booking-payment-label" className="grid grid-cols-3 gap-2">
                  {[
                    { id: "CARD", label: "Card" },
                    { id: "QR_CODE", label: "QR transfer" },
                    { id: "CASH", label: "Cash at studio" },
                  ].map((p) => (
                    <button
                      type="button"
                      key={p.id}
                      aria-pressed={paymentMethod === p.id}
                      onClick={() => setPaymentMethod(p.id as typeof paymentMethod)}
                      className={`py-2 px-2 max-sm:min-h-11 rounded-lg border text-[11px] font-mono font-bold transition-all ${
                        paymentMethod === p.id ? "bg-amber-500 text-on-accent border-amber-500" : "bg-raised border-line text-ink-muted hover:border-line-strong"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="booking-brief" className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Notes for the studio (optional)
                </label>
                <textarea
                  id="booking-brief"
                  rows={2}
                  placeholder="Concept, wardrobe, number of people, references…"
                  value={creativeBrief}
                  onChange={(e) => setCreativeBrief(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-line-strong bg-raised text-ink text-xs focus:outline-none focus:border-amber-500 resize-none"
                />
              </div>
            </div>
          </div>

          {/* Always in view: what's due now and the one button. */}
          <div data-booking-footer className="shrink-0 border-t border-line bg-panel px-6 py-4 space-y-3">
            {message && (
              <p role="alert" className={`text-xs ${message.tone === "error" ? "text-ink-red-400" : "text-ink-mid"}`}>
                {message.text}
              </p>
            )}
            <div className="flex items-center justify-between gap-3">
              <div className="text-xs font-mono">
                <div className="text-ink-muted text-[11px] uppercase">Deposit due now</div>
                <div className="text-ink-amber-400 font-bold tabular-nums">
                  {depositDue === null ? "Choose a package" : formatMoney(currency, depositDue)}
                </div>
              </div>
              <button
                type="button"
                onClick={handleConfirm}
                disabled={isPending || leaving}
                aria-busy={isPending || leaving || undefined}
                className="inline-flex min-h-11 items-center justify-center gap-2 px-5 rounded-lg bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-on-accent font-bold text-xs uppercase tracking-wider shadow-lg shadow-amber-500/20 disabled:opacity-50 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-amber-400"
              >
                {isPending || leaving ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Calendar className="size-4" aria-hidden="true" />}
                {isPending || leaving ? "Booking..." : "Confirm booking"}
              </button>
            </div>
          </div>
        </>
      )}
    </>
  );
}
