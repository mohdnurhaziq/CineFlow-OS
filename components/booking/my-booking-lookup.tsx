"use client";

import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { useState } from "react";
import Link from "next/link";
import {
  Search,
  Mail,
  Hash,
  AlertCircle,
  CalendarClock,
  FileText,
  Receipt,
  FolderLock,
  ArrowRight,
  Loader2,
} from "lucide-react";
import { lookupMyBooking, type MyBookingView } from "@/lib/actions/my-booking";
import { formatMoney } from "@/lib/money";
import { studioPath } from "@/lib/domain-name";
import { formatDay, formatStudioDate } from "@/lib/slot-time";

interface MyBookingLookupProps {
  tenantSlug: string;
  tenantName: string;
  initialCode?: string;
}

const STATUS_STYLES: Record<string, string> = {
  CONFIRMED: "bg-emerald-500/10 text-ink-emerald-300 border-emerald-500/20",
  PAID: "bg-emerald-500/10 text-ink-emerald-300 border-emerald-500/20",
  DELIVERED: "bg-emerald-500/10 text-ink-emerald-300 border-emerald-500/20",
  ACCEPTED: "bg-emerald-500/10 text-ink-emerald-300 border-emerald-500/20",
  PENDING: "bg-amber-500/10 text-ink-amber-300 border-amber-500/20",
  PENDING_VERIFICATION: "bg-amber-500/10 text-ink-amber-300 border-amber-500/20",
  SENT: "bg-amber-500/10 text-ink-amber-300 border-amber-500/20",
  OVERDUE: "bg-rose-500/10 text-ink-rose-300 border-rose-500/20",
  CANCELLED: "bg-rose-500/10 text-ink-rose-300 border-rose-500/20",
  DECLINED: "bg-rose-500/10 text-ink-rose-300 border-rose-500/20",
};

function StatusBadge({ status }: { status: string }) {
  const style = STATUS_STYLES[status] ?? "bg-control text-ink-mid border-line-strong";
  return (
    <span className={`px-2 py-0.5 rounded-md border text-[11px] font-mono uppercase tracking-wide ${style}`}>
      {status.replace(/_/g, " ")}
    </span>
  );
}

function humanize(value: string) {
  return value
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function MyBookingLookup({ tenantSlug, tenantName, initialCode = "" }: MyBookingLookupProps) {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState(initialCode);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [booking, setBooking] = useState<MyBookingView | null>(null);
  const [currency, setCurrency] = useState("USD");

  const money = (amount: number) => formatMoney(currency, amount);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const result = await lookupMyBooking({ tenantSlug, email, trackingCode: code });
      if (!result.success) {
        setBooking(null);
        setError(result.message);
      } else {
        setBooking(result.booking);
        setCurrency(result.currency);
      }
    } catch {
      setBooking(null);
      setError("An unexpected network error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-2xl space-y-6">
      <div className="space-y-2 text-center">
        <span className="text-[11px] font-mono uppercase tracking-widest text-ink-amber-400">
          Find your booking
        </span>
        <h1 className="text-2xl font-bold tracking-tight text-ink">{tenantName}</h1>
        <p className="text-xs text-ink-muted">
          Enter the email you booked with and your booking reference to see your booking, invoices,
          proposals and photos.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="p-6 rounded-2xl bg-panel border border-line shadow-2xl space-y-4"
      >
        {error && (
          <div
            role="alert"
            className="p-3.5 rounded-lg bg-rose-500/10 border border-rose-500/20 flex items-start gap-2.5 text-xs text-ink-rose-300"
          >
            <AlertCircle className="size-4 text-ink-rose-400 flex-shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="mb-email" className="text-xs font-mono text-ink-mid flex items-center gap-1.5">
              <Mail className="size-3.5 text-ink-amber-400" />
              Email Address
            </label>
            <input
              id="mb-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3.5 py-2.5 rounded-lg bg-raised border border-line focus:border-amber-500/60 focus:ring-1 focus:ring-amber-500/60 text-sm text-ink placeholder-ink-muted outline-none transition-colors"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="mb-code" className="text-xs font-mono text-ink-mid flex items-center gap-1.5">
              <Hash className="size-3.5 text-ink-amber-400" />
              Booking reference
            </label>
            <input
              id="mb-code"
              type="text"
              required
              autoComplete="off"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="BK-XXXXXXXX-XXXX"
              className="w-full px-3.5 py-2.5 rounded-lg bg-raised border border-line focus:border-amber-500/60 focus:ring-1 focus:ring-amber-500/60 text-sm text-ink placeholder-ink-muted outline-none transition-colors font-mono uppercase"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className={cn(buttonVariants({ size: "lg" }), "w-full")}
        >
          {loading ? (
            <>
              <Loader2 className="size-3.5 animate-spin" />
              <span>Looking up...</span>
            </>
          ) : (
            <>
              <Search className="size-3.5" />
              <span>Find My Booking</span>
            </>
          )}
        </button>
      </form>

      {booking && (
        <div className="space-y-4" aria-live="polite">
          {/* Booking summary */}
          <section className="p-5 rounded-2xl bg-panel border border-line space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-mono uppercase tracking-widest text-ink-muted">Booking</div>
                <div className="font-mono text-lg font-bold text-ink">{booking.trackingCode}</div>
                <div className="text-xs text-ink-muted">Hi {booking.clientName}</div>
              </div>
              <StatusBadge status={booking.status} />
            </div>

            <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-3 text-xs">
              <div>
                <dt className="text-ink-muted">Service</dt>
                <dd className="text-ink-soft">
                  {humanize(booking.category)} · {humanize(booking.discipline)}
                </dd>
              </div>
              <div>
                <dt className="text-ink-muted">Package</dt>
                <dd className="text-ink-soft">{booking.packageName ?? "None chosen"}</dd>
              </div>
              <div>
                <dt className="text-ink-muted">Deposit</dt>
                <dd className="text-ink-soft">
                  {money(booking.depositAmount)} ·{" "}
                  {booking.depositPaid ? "Paid" : "Awaiting payment / verification"}
                </dd>
              </div>
              <div>
                <dt className="text-ink-muted">Payment method</dt>
                <dd className="text-ink-soft">
                  {booking.paymentMethod ? humanize(booking.paymentMethod) : "—"}
                </dd>
              </div>
            </dl>

            {booking.slot && (
              <div className="flex items-center gap-2 p-3 rounded-lg bg-raised border border-line text-xs text-ink-soft">
                <CalendarClock className="size-4 text-ink-amber-400 flex-shrink-0" />
                <span>
                  {formatDay(booking.slot.date)} · {booking.slot.startTime} – {booking.slot.endTime}
                </span>
              </div>
            )}
          </section>

          {/* Invoices */}
          {booking.invoices.length > 0 && (
            <section className="p-5 rounded-2xl bg-panel border border-line space-y-3">
              <h2 className="text-sm font-bold text-ink flex items-center gap-2">
                <Receipt className="size-4 text-ink-amber-400" /> Invoices
              </h2>
              <ul className="divide-y divide-line/80">
                {booking.invoices.map((inv) => (
                  <li key={inv.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="space-y-0.5">
                      <div className="font-mono text-ink-soft">{inv.invoiceNumber}</div>
                      <div className="text-ink-muted">
                        {humanize(inv.milestoneType)} · due {formatStudioDate(inv.dueDate)}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-ink-soft">{money(inv.amount)}</span>
                      <StatusBadge status={inv.status} />
                      {inv.payUrl && (
                        <Link
                          href={inv.payUrl}
                          className={buttonVariants({ size: "sm" })}
                        >
                          Pay <ArrowRight className="size-3" />
                        </Link>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Proposals */}
          {booking.proposals.length > 0 && (
            <section className="p-5 rounded-2xl bg-panel border border-line space-y-3">
              <h2 className="text-sm font-bold text-ink flex items-center gap-2">
                <FileText className="size-4 text-ink-amber-400" /> Proposals
              </h2>
              <ul className="divide-y divide-line/80">
                {booking.proposals.map((p) => (
                  <li key={p.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="space-y-0.5">
                      <div className="text-ink-soft">{p.title}</div>
                      <div className="font-mono text-ink-muted">
                        {p.proposalNumber} · {money(p.totalPrice)}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <StatusBadge status={p.status} />
                      <Link href={p.url} className="inline-flex items-center gap-1 text-ink-amber-400 hover:text-ink-amber-300 font-semibold">
                        View <ArrowRight className="size-3" />
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Projects / Vault */}
          {booking.projects.length > 0 && (
            <section className="p-5 rounded-2xl bg-panel border border-line space-y-3">
              <h2 className="text-sm font-bold text-ink flex items-center gap-2">
                <FolderLock className="size-4 text-ink-amber-400" /> Galleries
              </h2>
              <ul className="divide-y divide-line/80">
                {booking.projects.map((p) => (
                  <li key={p.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="space-y-0.5">
                      <div className="text-ink-soft">{p.title}</div>
                      <div className="font-mono text-ink-muted">
                        {p.projectNumber} ·{" "}
                        {p.filesReleased ? "Full-resolution photos ready" : "Full resolution unlocks after the balance"}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <StatusBadge status={p.status} />
                      <Link href={p.vaultUrl} className="inline-flex items-center gap-1 text-ink-amber-400 hover:text-ink-amber-300 font-semibold">
                        Open Vault <ArrowRight className="size-3" />
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {booking.invoices.length === 0 &&
            booking.proposals.length === 0 &&
            booking.projects.length === 0 && (
              <p className="text-center text-xs text-ink-muted">
                No invoices, proposals or projects are linked to this booking yet. {tenantName} will
                add them here as your booking progresses.
              </p>
            )}
        </div>
      )}

      <div className="text-center">
        <Link
          href={studioPath(tenantSlug)}
          className="text-xs font-mono text-ink-muted hover:text-ink-mid transition-colors"
        >
          ← Back to {tenantName}
        </Link>
      </div>
    </div>
  );
}
