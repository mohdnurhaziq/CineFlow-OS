"use client";

import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { useState, useTransition } from "react";
import Link from "next/link";
import { ArrowUpRight, CalendarClock, CheckCircle2, ImageUp, Loader2, Mail, UserX, XCircle } from "lucide-react";
import { toast } from "sonner";
import type { BookingDetails } from "@/lib/bookings/details";
import type { BookingActionPowers } from "@/lib/auth/page-powers";
import { promoteBookingToProjectAction } from "@/lib/actions/admin-bookings";
import {
  cancelBooking,
  listRescheduleOptions,
  recordSessionOutcome,
  rescheduleBooking,
  resendBookingConfirmation,
  type RescheduleOption,
} from "@/lib/actions/admin-booking-lifecycle";
import { formatSlotDate, isSlotInPast } from "@/lib/slot-time";
import { bookingGalleryLink } from "@/lib/bookings/gallery-link";
import { studioPath } from "@/lib/domain-name";

interface BookingActionsProps {
  booking: BookingDetails;
  tenantId: string;
  tenantSlug: string;
  /** Bookings MANAGE: may move, cancel and resend the confirmation. */
  canManage: boolean;
  /** The recordPayments permission: may cancel a booking whose deposit was paid. */
  canRecordPayments: boolean;
  /** Mark done / no-show (Bookings MANAGE, or OWN on their own booking) and create the gallery (Galleries MANAGE). */
  actionPowers: BookingActionPowers;
  /** Called after a change so the caller can reload the booking and list. */
  onChanged: () => void;
}

type Mode = null | "cancel" | "reschedule";

const quiet = buttonVariants({ variant: "secondary" });
const input =
  "w-full px-3 py-2 rounded-lg bg-raised border border-line-strong text-xs text-ink placeholder-ink-muted focus:outline-none focus:border-amber-500";

/** What the studio can do with a booking from here: move, cancel, close out, and upload the photos. */
export function BookingActions({
  booking,
  tenantId,
  tenantSlug,
  canManage,
  canRecordPayments,
  actionPowers,
  onChanged,
}: BookingActionsProps) {
  const [mode, setMode] = useState<Mode>(null);
  const [reason, setReason] = useState("");
  const [options, setOptions] = useState<RescheduleOption[] | null>(null);
  const [target, setTarget] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const ids = { tenantId, tenantSlug, bookingId: booking.id };
  const upcoming = booking.status === "PENDING" || booking.status === "CONFIRMED";
  const started =
    !!booking.sessionDate && !!booking.slot && isSlotInPast({ date: booking.sessionDate, startTime: booking.slot.startTime });
  const canCancel = upcoming && canManage && (!booking.depositPaid || canRecordPayments);
  // Only a link they can follow: the gallery page would otherwise show No access.
  const galleryLink = bookingGalleryLink(
    actionPowers.galleries,
    actionPowers.viewerId,
    booking.assignees.map((a) => a.id)
  );

  const run = (fn: () => Promise<{ success: boolean; message?: string }>, done: string) =>
    start(async () => {
      setError(null);
      const res = await fn();
      if (!res.success) {
        setError(res.message ?? "Something went wrong.");
        return;
      }
      toast.success(done);
      setMode(null);
      onChanged();
    });

  // Not "run": nothing on the booking changes, and the toast names who the email went to.
  const resendConfirmation = () =>
    start(async () => {
      setError(null);
      const res = await resendBookingConfirmation(ids);
      if (res.success) toast.success(`Confirmation emailed to ${res.sentTo}.`);
      else setError(res.message);
    });

  const openReschedule = () => {
    setMode("reschedule");
    setError(null);
    setOptions(null);
    start(async () => {
      const res = await listRescheduleOptions(ids);
      if (res.success) setOptions(res.slots);
      else setError(res.message);
    });
  };

  if (!upcoming && booking.status !== "COMPLETED" && booking.status !== "DELIVERED") return null;

  return (
    <section className="px-5 pb-5 space-y-3" aria-label="Booking actions">
      <div className="text-[11px] font-mono uppercase tracking-wider text-ink-muted">Actions</div>

      {mode === null && (
        <div className="flex flex-wrap gap-2">
          {upcoming && canManage && (
            <button type="button" className={quiet} onClick={openReschedule}>
              <CalendarClock className="size-3.5" /> Move to another slot
            </button>
          )}
          {upcoming && canManage && (
            <button type="button" className={quiet} disabled={pending} onClick={resendConfirmation}>
              {pending ? <Loader2 className="size-3.5 animate-spin" /> : <Mail className="size-3.5" />} Resend confirmation email
            </button>
          )}
          {booking.status === "CONFIRMED" && started && actionPowers.canRecordOutcome && (
            <>
              <button
                type="button"
                className={cn(buttonVariants({ variant: "secondary" }), "border-emerald-500/40 text-ink-emerald-300 hover:border-emerald-500/60 hover:bg-emerald-500/10 hover:text-ink-emerald-200")}
                disabled={pending}
                onClick={() => run(() => recordSessionOutcome({ ...ids, outcome: "COMPLETED" }), "Session marked as done.")}
              >
                <CheckCircle2 className="size-3.5" /> Mark session done
              </button>
              <button
                type="button"
                className={quiet}
                disabled={pending}
                onClick={() => run(() => recordSessionOutcome({ ...ids, outcome: "NO_SHOW" }), "Marked as a no-show.")}
              >
                <UserX className="size-3.5" /> Client didn&apos;t show
              </button>
            </>
          )}
          {booking.project ? (
            galleryLink && (
              <Link
                href={studioPath(tenantSlug, `/admin/projects/${booking.project.id}${galleryLink === "upload" ? "#files" : ""}`)}
                className={galleryLink === "upload" ? buttonVariants() : quiet}
              >
                <ImageUp className="size-3.5" /> {galleryLink === "upload" ? "Upload photos" : "Open gallery"}
                <ArrowUpRight className="size-3 ml-0.5" />
              </Link>
            )
          ) : (
            booking.status !== "PENDING" &&
            actionPowers.canCreateGallery && (
              // Confirmed before every booking got a gallery: create it here.
              <button
                type="button"
                disabled={pending}
                className={buttonVariants()}
                onClick={() => run(() => promoteBookingToProjectAction(ids), "Gallery created. You can upload the photos now.")}
              >
                {pending ? <Loader2 className="size-3.5 animate-spin" /> : <ImageUp className="size-3.5" />} Create gallery
              </button>
            )
          )}
          {upcoming &&
            canManage &&
            (canCancel ? (
              <button type="button" className={buttonVariants({ variant: "danger" })} onClick={() => setMode("cancel")}>
                <XCircle className="size-3.5" /> Cancel booking
              </button>
            ) : (
              <p className="text-[11px] text-ink-muted self-center">Cancelling a paid booking needs the record-payments permission.</p>
            ))}
        </div>
      )}

      {mode === "cancel" && (
        <div className="space-y-2">
          <label htmlFor="cancel-reason" className="text-xs text-ink-mid block">
            Why is it being cancelled? The client sees this.
          </label>
          <textarea id="cancel-reason" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} className={input} />
          <p className="text-[11px] text-ink-muted">
            The slot reopens and anything unpaid is cancelled.
            {booking.depositPaid ? " The paid deposit stays on record: refund it outside the app if needed." : ""}
          </p>
          <div className="flex gap-2">
            <button type="button" className={quiet} onClick={() => setMode(null)}>
              Back
            </button>
            <button
              type="button"
              disabled={pending}
              className={buttonVariants({ variant: "destructive" })}
              onClick={() => run(() => cancelBooking({ ...ids, reason }), "Booking cancelled.")}
            >
              {pending && <Loader2 className="size-3.5 animate-spin" />} Cancel booking
            </button>
          </div>
        </div>
      )}

      {mode === "reschedule" && (
        <div className="space-y-2">
          <label htmlFor="reschedule-slot" className="text-xs text-ink-mid block">
            Move to an open slot in the same category
          </label>
          {options === null ? (
            <div className="text-xs text-ink-muted flex items-center gap-2">
              <Loader2 className="size-3.5 animate-spin" /> Loading open slots…
            </div>
          ) : options.length === 0 ? (
            <p className="text-xs text-ink-muted">No open slots in this category. Open one in the Calendar first.</p>
          ) : (
            <select id="reschedule-slot" value={target} onChange={(e) => setTarget(e.target.value)} className={input}>
              <option value="">Choose a slot…</option>
              {options.map((o) => (
                <option key={o.id} value={o.id}>
                  {formatSlotDate(o.date, { weekday: "short", day: "numeric", month: "short", year: "numeric" })} · {o.startTime} – {o.endTime}
                </option>
              ))}
            </select>
          )}
          <div className="flex gap-2">
            <button type="button" className={quiet} onClick={() => setMode(null)}>
              Back
            </button>
            <button
              type="button"
              disabled={pending || !target}
              className={buttonVariants()}
              onClick={() => run(() => rescheduleBooking({ ...ids, newSlotId: target }), "Booking moved. The client has been told.")}
            >
              {pending && <Loader2 className="size-3.5 animate-spin" />} Move booking
            </button>
          </div>
        </div>
      )}

      {error && <p className="text-xs text-ink-red-400">{error}</p>}
    </section>
  );
}
