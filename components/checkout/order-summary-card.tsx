"use client";

import { useEffect, useState } from "react";
import { Clock, Calendar, ShieldCheck, AlertCircle } from "lucide-react";
import { milestoneLabel } from "@/lib/labels";
import { SLOT_HOLD_NUDGE_SECONDS } from "@/lib/bookings/hold";
import { formatStudioDate, formatDay } from "@/lib/slot-time";
import { formatMoney } from "@/lib/money";

interface OrderSummaryCardProps {
  tenantName: string;
  currency: string;
  slot?: {
    id: string;
    startTime: string;
    endTime: string;
    date: Date | string;
    price: number;
    depositRequired: number;
    category: string;
    campaignTitle?: string | null;
    heldUntil?: Date | string | null;
  } | null;
  invoice?: {
    id: string;
    invoiceNumber: string;
    milestoneType: string;
    amount: number;
    dueDate: Date | string;
    project?: {
      title: string;
      projectNumber: string;
    } | null;
  } | null;
  onHoldExpired?: () => void;
  /** The studio prices this slot by package and none is chosen yet. */
  awaitingPackage?: boolean;
}

export function OrderSummaryCard({
  tenantName,
  currency,
  slot,
  invoice,
  onHoldExpired,
  awaitingPackage = false,
}: OrderSummaryCardProps) {

  // Time left on the slot's brief reservation (never shown as a clock; see the nudge below)
  const [secondsLeft, setSecondsLeft] = useState<number | null>(() => {
    if (!slot?.heldUntil) return null;
    const diff = Math.floor((new Date(slot.heldUntil).getTime() - Date.now()) / 1000);
    return Math.max(0, diff);
  });

  useEffect(() => {
    if (!slot?.heldUntil) return;

    const interval = setInterval(() => {
      const diff = Math.floor((new Date(slot.heldUntil!).getTime() - Date.now()) / 1000);
      if (diff <= 0) {
        setSecondsLeft(0);
        clearInterval(interval);
        if (onHoldExpired) onHoldExpired();
      } else {
        setSecondsLeft(diff);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [slot?.heldUntil, onHoldExpired]);

  const isUrgent = secondsLeft !== null && secondsLeft < SLOT_HOLD_NUDGE_SECONDS;

  const slotDateStr = slot?.date
    ? formatDay(slot.date)
    : null;

  return (
    <div className="rounded-2xl border border-line bg-panel overflow-hidden shadow-xl sticky top-6">
      {/* Top Banner */}
      <div className="p-5 border-b border-line bg-panel flex items-center justify-between">
        <div>
          <span className="text-[11px] font-mono uppercase tracking-widest text-ink-amber-400 block mb-0.5">
            ORDER SUMMARY
          </span>
          <h3 className="text-base font-bold text-ink tracking-tight">{tenantName}</h3>
        </div>

      </div>

      <div className="p-6 space-y-6">
        {/* Slot Booking Details */}
        {slot && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl border border-line/80 bg-raised/50 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono text-[11px] uppercase text-ink-muted">
                  {slot.category} {slot.campaignTitle ? `// ${slot.campaignTitle}` : ""}
                </span>
                <span className="text-ink-emerald-400 text-[11px] font-mono uppercase flex items-center gap-1">
                  <span className="size-1.5 rounded-full bg-emerald-400 animate-ping" />
                  Reserved Slot
                </span>
              </div>

              <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                <Calendar className="size-4 text-ink-amber-400 shrink-0" />
                <span>{slotDateStr}</span>
              </div>

              <div className="flex items-center gap-2 text-xs font-mono text-ink-mid">
                <Clock className="size-3.5 text-ink-muted shrink-0" />
                <span>
                  {slot.startTime} – {slot.endTime} (Production Session)
                </span>
              </div>
            </div>

            {/* Nudge when the reservation is about to run out */}
            {isUrgent && secondsLeft !== null && secondsLeft > 0 && (
              <div className="p-3 rounded-lg border border-red-500/30 bg-wash-red/20 text-ink-red-300 text-xs flex items-start gap-2">
                <AlertCircle className="size-4 text-ink-red-400 shrink-0 mt-0.5" />
                <p className="leading-snug">
                  Please complete your payment soon to keep this time slot.
                </p>
              </div>
            )}

            {secondsLeft === 0 && (
              <div className="p-3 rounded-lg border border-red-500/30 bg-wash-red/30 text-ink-red-300 text-xs flex items-start gap-2">
                <AlertCircle className="size-4 text-ink-red-400 shrink-0 mt-0.5" />
                <p className="leading-snug">
                  This time slot is no longer reserved for you. It may have been taken by someone else.
                </p>
              </div>
            )}

            {/* Financial Schedule */}
            <div className="pt-2 border-t border-line space-y-2.5 text-xs">
              {slot.price > 0 && !awaitingPackage && (
              <>
              <div className="flex justify-between text-ink-muted">
                <span>Session Price:</span>
                <span className="font-mono tabular-nums text-ink">
                  {formatMoney(currency, slot.price)}
                </span>
              </div>

              <div className="flex justify-between text-ink-muted">
                <span>Balance (invoiced once deposit is paid):</span>
                <span className="font-mono tabular-nums text-ink-muted">
                  {formatMoney(currency, Math.max(0, slot.price - slot.depositRequired))}
                </span>
              </div>
              </>
              )}

              <div className="pt-3 border-t border-line flex justify-between items-baseline">
                <div>
                  <span className="text-sm font-bold text-ink block">Deposit Due Now</span>
                  <span className="text-[11px] text-ink-amber-400/80 font-mono">
                    Locks studio crew &amp; equipment calendar
                  </span>
                </div>
                <div className="text-xl font-bold font-mono tabular-nums text-ink-amber-400">
                  {awaitingPackage ? (
                    <span className="text-sm">Choose a package</span>
                  ) : (
                    <>
                      {formatMoney(currency, slot.depositRequired)}
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Milestone Invoice Details */}
        {invoice && !slot && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl border border-line bg-raised/50 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono text-[11px] uppercase text-ink-amber-400">
                  {milestoneLabel(invoice.milestoneType)}
                </span>
                <span className="text-ink-muted font-mono text-[11px]">
                  {invoice.invoiceNumber}
                </span>
              </div>

              {invoice.project && (
                <div className="text-sm font-semibold text-ink">
                  {invoice.project.title}
                  <span className="block text-xs font-mono text-ink-muted font-normal">
                    Project Ref: #{invoice.project.projectNumber}
                  </span>
                </div>
              )}

              <div className="text-[11px] text-ink-muted pt-1 border-t border-line/80">
                Due Date:{" "}
                {formatStudioDate(invoice.dueDate)}
              </div>
            </div>

            <div className="pt-3 border-t border-line flex justify-between items-baseline">
              <div>
                <span className="text-sm font-bold text-ink block">Amount due</span>
                <span className="text-[11px] text-ink-emerald-400 font-mono">
                  {invoice.milestoneType === "FINAL_BALANCE_50" || invoice.milestoneType === "BOOKING_BALANCE"
                    ? "Unlocks your full-resolution downloads"
                    : invoice.milestoneType === "BOOKING_DEPOSIT"
                    ? "Confirms your booking"
                    : ""}
                </span>
              </div>
              <div className="text-2xl font-bold font-mono tabular-nums text-ink-amber-400">
                {formatMoney(currency, invoice.amount)}
              </div>
            </div>
          </div>
        )}

        {/* CineFlow Assurance Badge */}
        <div className="p-3 rounded-xl bg-raised/40 border border-line/60 flex items-center gap-3">
          <ShieldCheck className="size-5 text-ink-amber-400 shrink-0" />
          <div className="text-[11px] text-ink-muted leading-snug">
            You&apos;ll find the invoice, and the receipt once it&apos;s paid, in your account.
          </div>
        </div>
      </div>
    </div>
  );
}
