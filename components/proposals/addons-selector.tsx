"use client";

import { Check } from "lucide-react";
import { formatMoney } from "@/lib/money";

export interface AddOnItem {
  id: string;
  name: string;
  description: string;
  price: number;
  unit: string;
  quantity?: number;
  isSelected?: boolean;
}

interface AddonsSelectorProps {
  addOns: AddOnItem[];
  selectedIds: Set<string>;
  onToggle: (id: string) => void;
  currency: string;
  isReadOnly?: boolean;
}

export function AddonsSelector({
  addOns,
  selectedIds,
  onToggle,
  currency,
  isReadOnly = false,
}: AddonsSelectorProps) {

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <span className="text-[11px] font-mono uppercase tracking-wider text-ink-amber-400 block">
            CUSTOMIZE PRODUCTION SCOPE
          </span>
          <h3 className="text-lg font-bold text-ink tracking-tight">
            Optional Production Upgrades &amp; Line Items
          </h3>
        </div>
        <span className="text-xs font-mono text-ink-muted">
          {selectedIds.size} of {addOns.length} selected
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {addOns.map((addon) => {
          const isSelected = selectedIds.has(addon.id);

          return (
            <div
              key={addon.id}
              onClick={() => {
                if (!isReadOnly) onToggle(addon.id);
              }}
              className={`p-4 rounded-xl border text-left transition-all ${
                isReadOnly ? "cursor-default" : "cursor-pointer active:scale-[0.99]"
              } ${
                isSelected
                  ? "bg-gradient-to-r from-wash-amber/20 via-panel to-panel border-amber-500/60 shadow-lg shadow-amber-500/5"
                  : "bg-panel border-line hover:border-line-strong hover:bg-panel"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm text-ink">{addon.name}</span>
                    {isSelected && (
                      <span className="px-1.5 py-0.2 rounded text-[11px] font-mono uppercase font-bold bg-amber-500/10 text-ink-amber-400 border border-amber-500/30">
                        Added
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-ink-muted leading-relaxed font-sans">
                    {addon.description}
                  </p>
                </div>

                {/* Checkbox indicator & Price */}
                <div className="shrink-0 text-right space-y-1.5">
                  <div className="font-mono text-sm font-bold text-ink tabular-nums">
                    +{formatMoney(currency, addon.price)}
                  </div>

                  <div className="flex justify-end">
                    <div
                      className={`size-6 rounded-md border flex items-center justify-center transition-colors ${
                        isSelected
                          ? "bg-amber-500 border-amber-500 text-on-accent shadow-sm"
                          : "border-line-strong bg-raised text-transparent"
                      }`}
                    >
                      <Check className="size-3.5 stroke-[3]" />
                    </div>
                  </div>
                </div>
              </div>

              {addon.unit && addon.unit !== "fixed" && (
                <div className="mt-2 pt-2 border-t border-line/80 text-[11px] font-mono text-ink-muted">
                  Billing Unit: {addon.unit.replace(/_/g, " ").toUpperCase()}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
