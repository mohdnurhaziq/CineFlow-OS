"use client";

import { Layers, DollarSign, Camera, Wrench } from "lucide-react";
import { formatMoney } from "@/lib/money";

interface GearKpiSummaryProps {
  totalItems: number;
  /** All items at their day rate; null when this person can't see money (the card is left out). */
  totalDailyValue: number | null;
  onShootCount: number;
  maintenanceCount: number;
  currency: string;
}

export function GearKpiSummary({
  totalItems,
  totalDailyValue,
  onShootCount,
  maintenanceCount,
  currency,
}: GearKpiSummaryProps) {
  return (
    <div className={`grid grid-cols-2 gap-3 sm:gap-4 ${totalDailyValue === null ? "lg:grid-cols-3" : "lg:grid-cols-4"}`}>
      {/* Total Fleet Assets */}
      <div className="rounded-2xl border border-line bg-sunken p-4 sm:p-5 shadow-xl">
        <div className="flex items-center justify-between text-ink-muted text-xs font-mono mb-2">
          <span>Items</span>
          <Layers className="size-4 text-ink-amber-400" />
        </div>
        <div className="text-2xl sm:text-3xl font-extrabold text-ink font-mono tracking-tight">
          {totalItems}
        </div>
        <div className="text-[11px] text-ink-muted mt-1">Pieces of equipment</div>
      </div>

      {/* Daily Fleet Valuation */}
      {totalDailyValue !== null && (
      <div className="rounded-2xl border border-line bg-sunken p-4 sm:p-5 shadow-xl">
        <div className="flex items-center justify-between text-ink-muted text-xs font-mono mb-2">
          <span>Daily rental value</span>
          <DollarSign className="size-4 text-ink-emerald-400" />
        </div>
        <div className="text-2xl sm:text-3xl font-extrabold text-ink-emerald-400 font-mono tracking-tight">
          {formatMoney(currency, totalDailyValue)}
        </div>
        <div className="text-[11px] text-ink-muted mt-1">All items at their day rate</div>
      </div>
      )}

      {/* On Shoot Active */}
      <div className="rounded-2xl border border-indigo-500/20 bg-wash-indigo/10 p-4 sm:p-5 shadow-xl">
        <div className="flex items-center justify-between text-ink-indigo-300 text-xs font-mono mb-2">
          <span>On a shoot</span>
          <Camera className="size-4 text-ink-indigo-400" />
        </div>
        <div className="text-2xl sm:text-3xl font-extrabold text-ink-indigo-400 font-mono tracking-tight">
          {onShootCount}
        </div>
        <div className="text-[11px] text-ink-indigo-300/90 mt-1">Checked out right now</div>
      </div>

      {/* Maintenance Needed */}
      <div className={`rounded-2xl border p-4 sm:p-5 shadow-xl ${totalDailyValue === null ? "col-span-2 lg:col-span-1" : ""} ${
        maintenanceCount > 0
          ? "border-amber-500/30 bg-wash-amber/10"
          : "border-line bg-sunken"
      }`}>
        <div className="flex items-center justify-between text-xs font-mono mb-2 text-ink-muted">
          <span className={maintenanceCount > 0 ? "text-ink-amber-300" : ""}>In Maintenance</span>
          <Wrench className={`size-4 ${maintenanceCount > 0 ? "text-ink-amber-400" : "text-ink-muted"}`} />
        </div>
        <div className={`text-2xl sm:text-3xl font-extrabold font-mono tracking-tight ${
          maintenanceCount > 0 ? "text-ink-amber-400" : "text-ink"
        }`}>
          {maintenanceCount}
        </div>
        <div className="text-[11px] text-ink-muted mt-1">Flagged or being repaired</div>
      </div>
    </div>
  );
}
