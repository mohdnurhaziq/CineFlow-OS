"use client";

import { Lock, Mail, Phone, User } from "lucide-react";
import { AuthField } from "@/components/auth/client-auth-panel";
import type { BookingDetails, DetailField, DetailsMode } from "@/lib/bookings/confirm-booking";

/** The id of each field, so the form can bring the first one with a problem into view. */
export const detailFieldId = (field: DetailField) => `booking-${field}`;

interface BookingDetailsSectionProps {
  mode: DetailsMode;
  onModeChange: (mode: "register" | "signIn") => void;
  details: BookingDetails;
  onChange: (next: BookingDetails) => void;
  errors: Partial<Record<DetailField, string>>;
  /** The signed-in client, if any. */
  account: { name: string; email: string; phone: string } | null;
  onNotYou: () => void;
  /** Signed in to an account with no phone: ask for one. */
  needsPhone: boolean;
}

const fieldClass = "max-sm:min-h-11";
const switchClass =
  "inline-flex min-h-11 items-center text-xs font-semibold text-ink-amber-400 underline underline-offset-2 hover:text-ink-amber-300 sm:min-h-0";

/**
 * "Your details" in the booking form: new clients give name, email, phone and a password (their
 * account is made when they confirm); returning clients sign in here; a signed-in client sees who
 * they are booking as.
 */
export function BookingDetailsSection({ mode, onModeChange, details, onChange, errors, account, onNotYou, needsPhone }: BookingDetailsSectionProps) {
  const field = (name: DetailField, label: string, icon: typeof User, input: Record<string, unknown>) => {
    const id = detailFieldId(name);
    const error = errors[name];
    return (
      <div className="space-y-1">
        <AuthField
          id={id}
          label={label}
          icon={icon}
          className={fieldClass}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          value={details[name as keyof BookingDetails]}
          onChange={(e) => onChange({ ...details, [name]: e.target.value })}
          {...input}
        />
        {error && (
          <p id={`${id}-error`} className="text-[11px] text-ink-red-400">
            {error}
          </p>
        )}
      </div>
    );
  };

  return (
    <section aria-labelledby="booking-details-heading" className="space-y-3">
      <h3 id="booking-details-heading" className="text-xs font-semibold uppercase tracking-wider text-ink-mid">
        Your details
      </h3>

      {mode === "signedIn" && account ? (
        <>
          <div className="p-3 rounded-xl border border-line bg-panel flex items-center justify-between gap-3 text-xs">
            <div className="min-w-0 space-y-0.5">
              <div className="text-ink-muted text-[11px] uppercase font-mono">Booking as</div>
              <div className="text-ink font-semibold truncate">{account.name}</div>
              <div className="text-ink-muted truncate">{account.email}</div>
            </div>
            <button type="button" onClick={onNotYou} className="min-h-11 text-[11px] font-mono text-ink-muted hover:text-ink underline underline-offset-2 flex-shrink-0 sm:min-h-0">
              Not you?
            </button>
          </div>
          {needsPhone && field("phone", "Mobile number (WhatsApp)", Phone, { type: "tel", autoComplete: "tel", placeholder: "Include country code" })}
        </>
      ) : mode === "signIn" ? (
        <>
          {field("email", "Email address", Mail, { type: "email", autoComplete: "email", placeholder: "you@example.com" })}
          {field("password", "Password", Lock, { type: "password", autoComplete: "current-password" })}
          <button type="button" onClick={() => onModeChange("register")} className={switchClass}>
            New here? Create an account
          </button>
        </>
      ) : (
        <>
          {field("name", "Full name", User, { autoComplete: "name", placeholder: "As it should appear on invoices" })}
          {field("email", "Email address", Mail, { type: "email", autoComplete: "email", placeholder: "you@example.com" })}
          {field("phone", "Mobile number (WhatsApp)", Phone, { type: "tel", autoComplete: "tel", placeholder: "Include country code" })}
          {field("password", "Password", Lock, { type: "password", autoComplete: "new-password", placeholder: "At least 8 characters" })}
          <p className="text-[11px] text-ink-muted">Your password lets you see your booking, photos and invoices later.</p>
          <button type="button" onClick={() => onModeChange("signIn")} className={switchClass}>
            Already a client? Sign in
          </button>
        </>
      )}
    </section>
  );
}
