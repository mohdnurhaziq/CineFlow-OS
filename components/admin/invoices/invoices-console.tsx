"use client";

import { chipClass, chipCountClass, chipListClass } from "@/components/ui/tabs";
import { PageHeader } from "@/components/ui/page";
import { useMemo, useState } from "react";
import Link from "next/link";
import { Receipt, Search, Inbox } from "lucide-react";
import { formatStudioDate } from "@/lib/slot-time";
import { studioPath } from "@/lib/domain-name";
import { formatMoney } from "@/lib/money";

export interface InvoiceRow {
  id: string;
  invoiceNumber: string;
  type: string;
  typeLabel: string;
  /** PENDING, OVERDUE, PENDING_VERIFICATION, PAID, REJECTED, VOID */
  status: string;
  amount: number;
  clientName: string;
  clientEmail: string;
  /** Package and booking code, or project title and number. */
  reference: string | null;
  issuedAt: string;
  dueDate: string;
  paidAt: string | null;
}

type FilterId = "all" | "unpaid" | "review" | "paid" | "closed";

const FILTERS: { id: FilterId; label: string; statuses: string[] | null }[] = [
  { id: "all", label: "All", statuses: null },
  { id: "unpaid", label: "Unpaid", statuses: ["PENDING", "OVERDUE"] },
  { id: "review", label: "Awaiting verification", statuses: ["PENDING_VERIFICATION"] },
  { id: "paid", label: "Paid", statuses: ["PAID"] },
  { id: "closed", label: "Cancelled / rejected", statuses: ["VOID", "REJECTED"] },
];

const STATUS_STYLE: Record<string, { label: string; className: string }> = {
  PENDING: { label: "Unpaid", className: "bg-amber-500/10 text-ink-amber-400 border-amber-500/25" },
  OVERDUE: { label: "Overdue", className: "bg-red-500/10 text-ink-red-400 border-red-500/25" },
  PENDING_VERIFICATION: { label: "Awaiting verification", className: "bg-blue-500/10 text-ink-blue-400 border-blue-500/25" },
  PAID: { label: "Paid", className: "bg-emerald-500/10 text-ink-emerald-400 border-emerald-500/25" },
  REJECTED: { label: "Rejected", className: "bg-red-500/10 text-ink-red-400 border-red-500/25" },
  VOID: { label: "Cancelled", className: "bg-control text-ink-muted border-line-strong" },
};

function day(iso: string): string {
  return formatStudioDate(iso);
}

const COLS = "md:grid-cols-[1.1fr_1.4fr_1.6fr_0.9fr_0.9fr_9rem]";

export function InvoicesConsole({
  tenantSlug,
  currency,
  invoices,
  actions,
}: {
  tenantSlug: string;
  currency: string;
  invoices: InvoiceRow[];
  /** Header buttons, e.g. "New invoice" for the owner. */
  actions?: React.ReactNode;
}) {
  const [filter, setFilter] = useState<FilterId>("all");
  const [type, setType] = useState<string>("all");
  const [query, setQuery] = useState("");

  const types = useMemo(() => {
    const seen = new Map<string, string>();
    for (const inv of invoices) seen.set(inv.type, inv.typeLabel);
    return [...seen.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [invoices]);

  const money = (n: number) => formatMoney(currency, n);
  const sum = (statuses: string[]) => invoices.filter((i) => statuses.includes(i.status)).reduce((t, i) => t + i.amount, 0);
  const totals = {
    outstanding: sum(["PENDING", "OVERDUE"]),
    review: sum(["PENDING_VERIFICATION"]),
    collected: sum(["PAID"]),
  };

  const counts = useMemo(() => {
    const c = {} as Record<FilterId, number>;
    for (const f of FILTERS) c[f.id] = f.statuses ? invoices.filter((i) => f.statuses!.includes(i.status)).length : invoices.length;
    return c;
  }, [invoices]);

  const visible = useMemo(() => {
    const statuses = FILTERS.find((f) => f.id === filter)?.statuses;
    const q = query.trim().toLowerCase();
    return invoices.filter(
      (i) =>
        (!statuses || statuses.includes(i.status)) &&
        (type === "all" || i.type === type) &&
        (!q || [i.invoiceNumber, i.clientName, i.clientEmail, i.reference ?? ""].some((v) => v.toLowerCase().includes(q)))
    );
  }, [invoices, filter, type, query]);

  return (
    <div className="space-y-6">
      <PageHeader
        icon={Receipt}
        title="Invoices"
        description="Every invoice the studio has issued. Open one to record a payment, send a reminder, or print it."
        actions={
          <>
        {actions}
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          { label: "Outstanding", value: totals.outstanding, tone: "text-ink-amber-400" },
          { label: "Awaiting verification", value: totals.review, tone: "text-ink-blue-400" },
          { label: "Collected", value: totals.collected, tone: "text-ink-emerald-400" },
        ].map((t) => (
          <div key={t.label} className="p-4 rounded-2xl border border-line bg-sunken">
            <div className="text-[11px] font-mono uppercase tracking-widest text-ink-muted">{t.label}</div>
            <div className={`mt-1 text-xl font-bold font-mono tabular-nums ${t.tone}`}>{money(t.value)}</div>
          </div>
        ))}
      </div>

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div role="tablist" aria-label="Filter invoices by status" className={chipListClass}>
          {FILTERS.map((f) => {
            const active = filter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(f.id)}
                className={chipClass(active)}
              >
                {f.label}
                <span
                  className={chipCountClass(active, f.id === "review" && counts.review > 0)}
                >
                  {counts[f.id]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <label className="block">
            <span className="sr-only">Invoice type</span>
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="w-full sm:w-52 px-3 py-2 rounded-lg bg-raised border border-line-strong text-xs text-ink focus:outline-none focus:border-amber-500"
            >
              <option value="all">All types</option>
              {types.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="relative block sm:w-64">
            <span className="sr-only">Search invoices</span>
            <Search className="size-3.5 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Number, client, booking or project"
              className="w-full pl-8 pr-3 py-2 rounded-lg bg-raised border border-line-strong text-xs text-ink placeholder-ink-muted focus:outline-none focus:border-amber-500"
            />
          </label>
        </div>
      </div>

      <div className="rounded-2xl border border-line bg-sunken overflow-hidden">
        <div className={`hidden md:grid ${COLS} gap-4 px-5 py-2.5 border-b border-line text-[11px] font-mono uppercase tracking-widest text-ink-muted`}>
          <span>Invoice</span>
          <span>Client</span>
          <span>For</span>
          <span>Due / paid</span>
          <span className="text-right">Amount</span>
          <span className="text-right">Status</span>
        </div>

        {visible.length === 0 ? (
          <div className="py-14 px-6 text-center space-y-2">
            <Inbox className="size-8 text-ink-muted mx-auto" />
            <p className="text-sm text-ink-mid">{query || type !== "all" ? "No invoices match." : "No invoices here yet."}</p>
          </div>
        ) : (
          <ul className="divide-y divide-line/70">
            {visible.map((inv) => {
              const style = STATUS_STYLE[inv.status] ?? { label: inv.status, className: "bg-control text-ink-muted border-line-strong" };
              return (
                <li key={inv.id}>
                  <Link
                    href={studioPath(tenantSlug, `/admin/invoices/${inv.id}`)}
                    className={`grid grid-cols-[1fr_auto] ${COLS} gap-x-4 gap-y-1 px-5 py-3.5 items-center hover:bg-raised/60 focus-visible:bg-raised/60 focus-visible:outline-none transition-colors`}
                  >
                    <span className="min-w-0">
                      <span className="block text-xs font-mono text-ink">{inv.invoiceNumber}</span>
                      <span className="block text-[11px] text-ink-muted">Issued {day(inv.issuedAt)}</span>
                    </span>
                    <span className="md:hidden justify-self-end">
                      <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-mono border ${style.className}`}>{style.label}</span>
                    </span>
                    <span className="min-w-0 col-span-2 md:col-span-1">
                      <span className="block text-xs text-ink-soft truncate">{inv.clientName}</span>
                      <span className="block text-[11px] text-ink-muted truncate">{inv.clientEmail}</span>
                    </span>
                    <span className="min-w-0 col-span-2 md:col-span-1">
                      <span className="block text-xs text-ink-soft font-medium">{inv.typeLabel}</span>
                      {inv.reference && (
                        <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded text-[11px] font-mono bg-control/80 text-ink-mid border border-line-strong/60 truncate max-w-full">
                          {inv.reference}
                        </span>
                      )}
                    </span>
                    <span className="text-[11px] text-ink-muted">
                      {inv.status === "PAID" && inv.paidAt ? `Paid ${day(inv.paidAt)}` : `Due ${day(inv.dueDate)}`}
                    </span>
                    <span className="text-xs font-mono tabular-nums text-ink md:text-right">{money(inv.amount)}</span>
                    <span className="hidden md:block justify-self-end">
                      <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-mono border whitespace-nowrap ${style.className}`}>
                        {style.label}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
