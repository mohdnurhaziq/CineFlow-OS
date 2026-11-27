"use client";

import { CheckCircle2, AlertTriangle, Package, Check, Clock } from "lucide-react";
import type { KitBundleRow } from "./kit-bundle-dialog";
import { useDialog } from "@/lib/use-dialog";
import { conditionLabel, gearStatusLabel } from "@/lib/labels";
import { disciplineLabel } from "@/lib/labels";
import { formatMoney } from "@/lib/money";
import { DialogCloseButton } from "@/components/ui/dialog-close-button";

interface KitBundleBomViewerProps {
  bundle: KitBundleRow | null;
  currency: string;
  /** Invoices VIEW: without it no rates are shown. */
  showRates: boolean;
  onClose: () => void;
}

export function KitBundleBomViewer({
  bundle,
  currency,
  showRates,
  onClose,
}: KitBundleBomViewerProps) {
  const dialog = useDialog(!!bundle, onClose);
  if (!bundle) return null;

  // Determine readiness
  const totalItems = bundle.items.length;
  const availableItems = bundle.items.filter((bi) => bi.item.status === "AVAILABLE").length;
  const isReady = availableItems === totalItems && totalItems > 0;

  const aggregateValuation = bundle.items.reduce(
    (sum, bi) => sum + (bi.item.dailyRate || 0) * bi.quantity,
    0
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-scrim/80 backdrop-blur-sm animate-in fade-in-0">
      <div {...dialog} aria-labelledby="kit-bundle-bom-viewer-title" className="relative w-full max-w-xl rounded-2xl border border-line bg-sunken p-6 shadow-2xl max-h-[90vh] overflow-y-auto space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between pb-4 border-b border-line">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-control text-ink-mid border border-line-strong">
                {disciplineLabel(bundle.discipline)}
              </span>
              {isReady ? (
                <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-ink-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                  <CheckCircle2 className="size-3" />
                  <span>100% READY TO DISPATCH</span>
                </span>
              ) : (
                <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-amber-500/10 text-ink-amber-400 border border-amber-500/30 flex items-center gap-1">
                  <AlertTriangle className="size-3" />
                  <span>PARTIAL / CONFLICT DETECTED</span>
                </span>
              )}
            </div>
            <h3 id="kit-bundle-bom-viewer-title" className="text-lg font-bold text-ink tracking-tight flex items-center gap-2">
              <Package className="size-5 text-ink-amber-400" />
              <span>{bundle.name}</span>
            </h3>
            <p className="text-xs text-ink-muted mt-1">{bundle.description}</p>
          </div>

          <DialogCloseButton onClick={onClose} />
        </div>

        {/* Pricing Summary */}
        <div className={`grid ${showRates ? "grid-cols-2" : "grid-cols-1"} gap-3 p-3 rounded-xl bg-page border border-line text-xs font-mono`}>
          {showRates && (
          <div>
            <span className="text-ink-muted block">Package Daily Rate:</span>
            <span className="text-sm font-bold text-ink-emerald-400">
              {formatMoney(currency, bundle.dailyRate || aggregateValuation)} / day
            </span>
          </div>
          )}
          <div>
            <span className="text-ink-muted block">Readiness Ratio:</span>
            <span className="text-sm font-bold text-ink">
              {availableItems} / {totalItems} constituent items available
            </span>
          </div>
        </div>

        {/* Constituent BOM Items Table */}
        <div className="space-y-2">
          <div className="text-xs font-mono uppercase tracking-wider text-ink-muted font-semibold">
            Bill of Materials (BOM) Line Items
          </div>

          <div className="divide-y divide-line/80 rounded-xl border border-line overflow-hidden bg-raised/40">
            {bundle.items.map((bItem) => {
              const item = bItem.item;
              const isItemAvail = item.status === "AVAILABLE";

              return (
                <div
                  key={bItem.id}
                  className="p-3 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex-1">
                    <div className="font-semibold text-ink flex items-center gap-2">
                      <span>{item.name}</span>
                      <span className="text-[11px] font-mono text-ink-muted">
                        x{bItem.quantity}
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-ink-muted mt-0.5">
                      SKU: {item.sku} • {item.category} • Condition: {conditionLabel(item.condition)}
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold border ${
                        isItemAvail
                          ? "bg-emerald-500/10 text-ink-emerald-400 border-emerald-500/30"
                          : "bg-indigo-500/10 text-ink-indigo-400 border-indigo-500/30"
                      }`}
                    >
                      {isItemAvail ? (
                        <>
                          <Check className="size-3" />
                          <span>Available</span>
                        </>
                      ) : (
                        <>
                          <Clock className="size-3" />
                          <span>{gearStatusLabel(item.status)}</span>
                        </>
                      )}
                    </span>
                    {showRates && (
                      <div className="text-[11px] font-mono text-ink-muted mt-0.5">
                        {formatMoney(currency, (item.dailyRate || 0) * bItem.quantity)} / day
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end pt-2 border-t border-line">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-control hover:bg-control-strong text-ink text-xs font-mono transition-colors"
          >
            Close BOM Inspector
          </button>
        </div>
      </div>
    </div>
  );
}
