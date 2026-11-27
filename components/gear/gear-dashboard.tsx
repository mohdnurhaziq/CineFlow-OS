"use client";

import { tabClass, tabListClass } from "@/components/ui/tabs";
import { PageHeader } from "@/components/ui/page";
import { buttonVariants } from "@/components/ui/button";
import { useEffect, useState } from "react";
import {
  Layers,
  Package,
  ClipboardCheck,
  Plus,
  Search,
  Trash2,
  Edit2,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Camera,
  Wrench,
  ShieldCheck,
  Scan,
} from "lucide-react";
import { GearKpiSummary } from "./gear-kpi-summary";
import { GearItemDialog, type InventoryItemRow } from "./gear-item-dialog";
import { KitBundleDialog, type KitBundleRow } from "./kit-bundle-dialog";
import { KitBundleBomViewer } from "./kit-bundle-bom-viewer";
import {
  InspectionDialog,
  type ReservationWithDetails,
} from "./inspection-dialog";
import { GearScannerConsole } from "./gear-scanner-console";
import {
  deleteGearItem,
  deleteKitBundle,
  quarantineGearItem,
  releaseGearFromMaintenance,
} from "@/lib/actions/gear";
import { conditionLabel } from "@/lib/labels";
import { disciplineLabel } from "@/lib/labels";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useRouter } from "next/navigation";
import { checkoutWindow } from "@/lib/gear/checkout-window";
import { toast } from "sonner";
import { formatSlotDate } from "@/lib/slot-time";
import { formatMoney } from "@/lib/money";

interface GearDashboardProps {
  tenantId: string;
  tenantSlug: string;
  currency: string;
  initialItems: InventoryItemRow[];
  initialBundles: KitBundleRow[];
  initialReservations: ReservationWithDetails[];
  /** The signed-in staff member, shown as the inspector on check-out and check-in. */
  inspectorName: string;
  /**
   * Production MANAGE: add, edit and delete gear and kits, quarantine and clear maintenance.
   * Without it (Production VIEW) only the on-set actions stay: check-out and check-in
   * inspections, and the scan console's check-out, return and flags.
   */
  canManage: boolean;
  /** Invoices VIEW: day rates are money, so without it they are left out everywhere (and not sent). */
  showRates: boolean;
}

export function GearDashboard({
  tenantId,
  tenantSlug,
  currency,
  initialItems,
  initialBundles,
  initialReservations,
  inspectorName,
  canManage,
  showRates,
}: GearDashboardProps) {
  const { confirm, confirmDialog } = useConfirm();
  const [activeTab, setActiveTab] = useState<"ITEMS" | "BUNDLES" | "RESERVATIONS">("ITEMS");

  // State
  const [items, setItems] = useState<InventoryItemRow[]>(initialItems);
  const [bundles, setBundles] = useState<KitBundleRow[]>(initialBundles);
  const [reservations, setReservations] = useState<ReservationWithDetails[]>(initialReservations);
  // After a save, router.refresh() brings new props; keep the lists in step without a full
  // page reload (which also lost the open tab).
  const router = useRouter();
  useEffect(() => setItems(initialItems), [initialItems]);
  useEffect(() => setBundles(initialBundles), [initialBundles]);
  useEffect(() => setReservations(initialReservations), [initialReservations]);

  // Filters for Items
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Dialog States
  const [isItemDialogOpen, setIsItemDialogOpen] = useState(false);
  const [itemToEdit, setItemToEdit] = useState<InventoryItemRow | null>(null);

  const [isBundleDialogOpen, setIsBundleDialogOpen] = useState(false);
  const [bundleToEdit, setBundleToEdit] = useState<KitBundleRow | null>(null);

  const [inspectingBundle, setInspectingBundle] = useState<KitBundleRow | null>(null);

  const [inspectionReservation, setInspectionReservation] = useState<ReservationWithDetails | null>(null);
  const [inspectionMode, setInspectionMode] = useState<"PRE_SHOOT" | "POST_SHOOT">("PRE_SHOOT");
  const [isInspectionDialogOpen, setIsInspectionDialogOpen] = useState(false);
  const [isScannerOpen, setIsScannerOpen] = useState(false);

  // KPI calculations
  const totalItemsCount = items.length;
  const totalDailyValue = items.reduce((sum, item) => sum + (item.dailyRate || 0), 0);
  const onShootCount = items.filter((item) => item.status === "ON_SHOOT").length;
  const maintenanceCount = items.filter(
    (item) => item.status === "MAINTENANCE" || item.condition === "DAMAGED"
  ).length;

  // Filtered items
  const filteredItems = items.filter((item) => {
    if (categoryFilter !== "ALL" && item.category !== categoryFilter) return false;
    if (statusFilter !== "ALL" && item.status !== statusFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = item.name.toLowerCase().includes(q);
      const matchSku = item.sku.toLowerCase().includes(q);
      const matchSerial = (item.serialNumber || "").toLowerCase().includes(q);
      if (!matchName && !matchSku && !matchSerial) return false;
    }
    return true;
  });

  const categories = Array.from(new Set(items.map((i) => i.category))).sort();

  const handleDeleteItem = async (id: string) => {
    if (!(await confirm({ title: "Delete this item?", message: "It will be removed from your gear list.", confirmLabel: "Delete" }))) return;
    const res = await deleteGearItem({ id, tenantId, tenantSlug });
    if (res.success) {
      setItems((prev) => prev.filter((i) => i.id !== id));
    } else {
      alert(res.message || "Failed to delete item.");
    }
  };

  const handleDeleteBundle = async (id: string) => {
    if (!(await confirm({ title: "Delete this kit?", message: "The items in it stay in your gear list.", confirmLabel: "Delete" }))) return;
    const res = await deleteKitBundle({ id, tenantId, tenantSlug });
    if (res.success) {
      setBundles((prev) => prev.filter((b) => b.id !== id));
    } else {
      alert(res.error || "Failed to delete bundle.");
    }
  };

  const handleQuarantineItem = async (item: InventoryItemRow) => {
    if (
      !(await confirm({
        title: `Quarantine "${item.name}"?`,
        message: "This marks the asset as In Repair / Maintenance and prevents it from being reserved or checked out.",
        confirmLabel: "Quarantine Asset",
        destructive: true,
      }))
    )
      return;

    const res = await quarantineGearItem({
      itemId: item.id,
      tenantId,
      tenantSlug,
      condition: "MAINTENANCE_NEEDED",
    });

    if (res.success) {
      toast.warning(res.message);
      setItems((prev) =>
        prev.map((i) =>
          i.id === item.id ? { ...i, status: "MAINTENANCE", condition: "MAINTENANCE_NEEDED" } : i
        )
      );
      router.refresh();
    } else {
      toast.error(res.message || "Failed to quarantine item.");
    }
  };

  const handleReleaseMaintenance = async (item: InventoryItemRow) => {
    const res = await releaseGearFromMaintenance({
      itemId: item.id,
      tenantId,
      tenantSlug,
      condition: "GOOD",
    });

    if (res.success) {
      toast.success(res.message);
      setItems((prev) =>
        prev.map((i) => (i.id === item.id ? { ...i, status: "AVAILABLE", condition: "GOOD" } : i))
      );
      router.refresh();
    } else {
      toast.error(res.message || "Failed to release item.");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        icon={Layers}
        title="Gear"
        description="Your equipment, kits, and the checks before and after each shoot."
        actions={
          <>
          <button
            type="button"
            onClick={() => setIsScannerOpen(true)}
            className={buttonVariants({ variant: "secondary" })}
          >
            <Scan className="size-4 text-ink-amber-400" />
            <span>Scan Asset / SKU</span>
          </button>

          {canManage && activeTab === "ITEMS" && (
            <button
              type="button"
              onClick={() => {
                setItemToEdit(null);
                setIsItemDialogOpen(true);
              }}
              className={buttonVariants()}
            >
              <Plus className="size-4" />
              <span>Add Equipment</span>
            </button>
          )}

          {canManage && activeTab === "BUNDLES" && (
            <button
              type="button"
              onClick={() => {
                setBundleToEdit(null);
                setIsBundleDialogOpen(true);
              }}
              className={buttonVariants()}
            >
              <Plus className="size-4" />
              <span>Create Kit Bundle</span>
            </button>
          )}
          </>
        }
      />

      {/* KPI Overview Metrics */}
      <GearKpiSummary
        totalItems={totalItemsCount}
        totalDailyValue={showRates ? totalDailyValue : null}
        onShootCount={onShootCount}
        maintenanceCount={maintenanceCount}
        currency={currency}
      />

      {/* Main Tab Navigation */}
      <div className={tabListClass}>
        <button
          type="button"
          onClick={() => setActiveTab("ITEMS")}
          className={tabClass(activeTab === "ITEMS")}
        >
          <Layers className="size-4" />
          <span>Equipment ({items.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("BUNDLES")}
          className={tabClass(activeTab === "BUNDLES")}
        >
          <Package className="size-4" />
          <span>Kits ({bundles.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("RESERVATIONS")}
          className={tabClass(activeTab === "RESERVATIONS")}
        >
          <ClipboardCheck className="size-4" />
          <span>Reservations &amp; checks ({reservations.length})</span>
        </button>
      </div>

      {/* TAB 1: EQUIPMENT FLEET REGISTRY */}
      {activeTab === "ITEMS" && (
        <div className="space-y-4">
          {/* Filters & Search Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-2xl bg-sunken border border-line">
            {/* Search */}
            <div className="relative flex-1 max-w-md">
              <Search className="size-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by asset name, SKU, or serial..."
                className="w-full pl-9 pr-4 py-2 rounded-xl bg-raised border border-line text-xs text-ink placeholder-ink-muted focus:outline-none focus:border-amber-500"
              />
            </div>

            {/* Category and Status Dropdowns */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-3 py-2 rounded-xl bg-raised border border-line text-ink-mid focus:outline-none focus:border-amber-500"
              >
                <option value="ALL">All Categories</option>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 rounded-xl bg-raised border border-line text-ink-mid focus:outline-none focus:border-amber-500"
              >
                <option value="ALL">All Statuses</option>
                <option value="AVAILABLE">Available</option>
                <option value="ON_SHOOT">On a shoot</option>
                <option value="RESERVED">Reserved</option>
                <option value="MAINTENANCE">In repair</option>
              </select>
            </div>
          </div>

          {/* Table */}
          <div className="rounded-2xl border border-line bg-sunken overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-raised/80 border-b border-line text-ink-muted font-mono uppercase text-[11px] tracking-wider">
                  <tr>
                    <th className="py-3 px-4">Asset / Equipment</th>
                    <th className="py-3 px-3">SKU & Serial</th>
                    <th className="py-3 px-3">Category</th>
                    <th className="py-3 px-3">Condition</th>
                    <th className="py-3 px-3">Status</th>
                    {showRates && <th className="py-3 px-3">Daily Rate</th>}
                    <th className="py-3 px-3">Vault Location</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/80">
                  {filteredItems.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-ink-muted font-mono text-xs">
                        No equipment assets found matching your filter criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredItems.map((item) => {
                      const isAvail = item.status === "AVAILABLE";
                      const isOnShoot = item.status === "ON_SHOOT";
                      const isReserved = item.status === "RESERVED";

                      return (
                        <tr
                          key={item.id}
                          className="hover:bg-raised/50 transition-colors"
                        >
                          <td className="py-3.5 px-4 font-semibold text-ink">
                            <div>{item.name}</div>
                            <div className="text-[11px] font-mono text-ink-muted">
                              {disciplineLabel(item.discipline)}
                            </div>
                          </td>
                          <td className="py-3.5 px-3 font-mono text-ink-mid whitespace-nowrap">
                            <span className="font-bold text-ink-amber-400">{item.sku}</span>
                            {item.serialNumber && (
                              <div className="text-[11px] text-ink-muted">
                                S/N: {item.serialNumber}
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-3 text-ink-mid font-medium">
                            {item.category}
                          </td>
                          <td className="py-3.5 px-3">
                            <span
                              className={`inline-block px-2 py-0.5 rounded text-[11px] font-mono font-medium ${
                                item.condition === "EXCELLENT"
                                  ? "bg-emerald-500/10 text-ink-emerald-400 border border-emerald-500/20"
                                  : item.condition === "GOOD"
                                  ? "bg-blue-500/10 text-ink-blue-400 border border-blue-500/20"
                                  : item.condition === "FAIR"
                                  ? "bg-control text-ink-muted border border-line-strong"
                                  : "bg-red-500/10 text-ink-red-400 border border-red-500/20"
                              }`}
                            >
                              {conditionLabel(item.condition)}
                            </span>
                          </td>
                          <td className="py-3.5 px-3">
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold border ${
                                isAvail
                                  ? "bg-emerald-500/10 text-ink-emerald-400 border-emerald-500/30"
                                  : isOnShoot
                                  ? "bg-indigo-500/10 text-ink-indigo-400 border-indigo-500/30"
                                  : isReserved
                                  ? "bg-purple-500/10 text-ink-purple-400 border-purple-500/30"
                                  : "bg-amber-500/10 text-ink-amber-400 border-amber-500/30"
                              }`}
                            >
                              {isAvail ? (
                                <>
                                  <span className="size-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                  <span>Available</span>
                                </>
                              ) : isOnShoot ? (
                                <>
                                  <Camera className="size-3" />
                                  <span>On a shoot</span>
                                </>
                              ) : isReserved ? (
                                <>
                                  <Clock className="size-3" />
                                  <span>Reserved</span>
                                </>
                              ) : (
                                <>
                                  <Wrench className="size-3" />
                                  <span>In repair</span>
                                </>
                              )}
                            </span>
                          </td>
                          {showRates && (
                            <td className="py-3.5 px-3 font-mono font-bold text-ink-emerald-400">
                              {formatMoney(currency, item.dailyRate || 0)}
                            </td>
                          )}
                          <td className="py-3.5 px-3 font-mono text-ink-muted text-[11px]">
                            {item.location || "Vault A"}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            {canManage && (
                            <div className="flex items-center justify-end gap-1.5">
                              {item.status === "MAINTENANCE" ? (
                                <button
                                  type="button"
                                  onClick={() => handleReleaseMaintenance(item)}
                                  className="p-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-ink-emerald-400 hover:bg-emerald-500 hover:text-on-accent transition-colors cursor-pointer"
                                  title="Clear Maintenance & Return to Fleet"
                                >
                                  <ShieldCheck className="size-3.5" />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleQuarantineItem(item)}
                                  className="p-1.5 rounded-lg bg-raised border border-line text-ink-muted hover:text-ink-amber-400 hover:border-amber-500/40 transition-colors cursor-pointer"
                                  title="Quarantine for Maintenance / Repair"
                                >
                                  <Wrench className="size-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setItemToEdit(item);
                                  setIsItemDialogOpen(true);
                                }}
                                className="p-1.5 rounded-lg bg-raised border border-line text-ink-muted hover:text-ink transition-colors cursor-pointer"
                                title="Edit Item"
                              >
                                <Edit2 className="size-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteItem(item.id)}
                                className="p-1.5 rounded-lg bg-raised border border-line text-ink-muted hover:text-ink-red-400 transition-colors"
                                title="Delete Item"
                              >
                                <Trash2 className="size-3.5" />
                              </button>
                            </div>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: KIT BUNDLES & BOM */}
      {activeTab === "BUNDLES" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {bundles.length === 0 ? (
              <div className="col-span-full py-12 text-center text-ink-muted font-mono text-xs rounded-2xl border border-dashed border-line">
                No kit bundles configured yet. Create a bundle recipe to assemble modular BOMs.
              </div>
            ) : (
              bundles.map((bundle) => {
                const totalItems = bundle.items.length;
                const availableItems = bundle.items.filter(
                  (bi) => bi.item.status === "AVAILABLE"
                ).length;
                const isReady = availableItems === totalItems && totalItems > 0;

                const valuation =
                  bundle.dailyRate ||
                  bundle.items.reduce(
                    (sum, bi) => sum + (bi.item.dailyRate || 0) * bi.quantity,
                    0
                  );

                return (
                  <div
                    key={bundle.id}
                    className="rounded-2xl border border-line bg-sunken p-5 shadow-xl flex flex-col justify-between space-y-4 hover:border-line-strong transition-colors"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-control text-ink-mid border border-line-strong">
                          {disciplineLabel(bundle.discipline)}
                        </span>

                        {isReady ? (
                          <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md bg-emerald-500/10 text-ink-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                            <CheckCircle2 className="size-3" />
                            <span>100% READY</span>
                          </span>
                        ) : (
                          <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md bg-amber-500/10 text-ink-amber-400 border border-amber-500/30 flex items-center gap-1">
                            <AlertTriangle className="size-3" />
                            <span>PARTIAL ({availableItems}/{totalItems})</span>
                          </span>
                        )}
                      </div>

                      <h3 className="text-base font-bold text-ink tracking-tight leading-snug">
                        {bundle.name}
                      </h3>
                      <p className="text-xs text-ink-muted mt-1 line-clamp-2">
                        {bundle.description}
                      </p>

                      <div className="mt-4 pt-3 border-t border-line/80 flex items-center justify-between text-xs font-mono">
                        <span className="text-ink-muted">
                          {totalItems} Constituent BOM Items
                        </span>
                        {showRates && (
                          <span className="font-bold text-ink-emerald-400">
                            {formatMoney(currency, valuation)} / day
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setInspectingBundle(bundle)}
                        className="flex-1 py-2 px-3 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-ink-amber-400 border border-amber-500/30 text-xs font-mono font-semibold transition-colors cursor-pointer text-center"
                      >
                        Inspect BOM & Availability
                      </button>

                      {canManage && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setBundleToEdit(bundle);
                            setIsBundleDialogOpen(true);
                          }}
                          className="p-2 rounded-xl bg-raised border border-line text-ink-muted hover:text-ink transition-colors"
                          title="Edit Bundle"
                        >
                          <Edit2 className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteBundle(bundle.id)}
                          className="p-2 rounded-xl bg-raised border border-line text-ink-muted hover:text-ink-red-400 transition-colors"
                          title="Delete Bundle"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 3: SHOOT RESERVATIONS & INSPECTIONS */}
      {activeTab === "RESERVATIONS" && (
        <div className="rounded-2xl border border-line bg-sunken overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-raised/80 border-b border-line text-ink-muted font-mono uppercase text-[11px] tracking-wider">
                <tr>
                  <th className="py-3 px-4">Project</th>
                  <th className="py-3 px-4">Equipment Item</th>
                  <th className="py-3 px-3">Window Dates</th>
                  <th className="py-3 px-3">Reservation Status</th>
                  <th className="py-3 px-3">Inspection Audit</th>
                  <th className="py-3 px-4 text-right">Inspection Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/80">
                {reservations.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-ink-muted font-mono text-xs">
                      No shoot reservations recorded.
                    </td>
                  </tr>
                ) : (
                  reservations.map((res) => {
                    const isReserved = res.status === "RESERVED";
                    const isCheckedOut = res.status === "CHECKED_OUT";
                    const isReturned = res.status === "RETURNED";
                    const checkout = isReserved ? checkoutWindow(res) : null;

                    const startStr =
                      res.startDate instanceof Date
                        ? formatSlotDate(res.startDate, { day: "numeric", month: "short" })
                        : String(res.startDate);
                    const endStr =
                      res.endDate instanceof Date
                        ? formatSlotDate(res.endDate, { day: "numeric", month: "short" })
                        : String(res.endDate);

                    return (
                      <tr key={res.id} className="hover:bg-raised/50 transition-colors">
                        <td className="py-3.5 px-4 font-semibold text-ink">
                          <div>{res.project.title}</div>
                          <div className="text-[11px] font-mono text-ink-amber-400">
                            {res.project.projectNumber}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-ink-soft">{res.item.name}</div>
                          <div className="text-[11px] font-mono text-ink-muted">
                            {res.item.sku} • condition: {conditionLabel(res.item.condition)}
                          </div>
                        </td>
                        <td className="py-3.5 px-3 font-mono text-ink-mid">
                          {startStr} – {endStr}
                        </td>
                        <td className="py-3.5 px-3">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold border ${
                              isCheckedOut
                                ? "bg-indigo-500/10 text-ink-indigo-400 border-indigo-500/30"
                                : isReserved
                                ? "bg-purple-500/10 text-ink-purple-400 border-purple-500/30"
                                : "bg-emerald-500/10 text-ink-emerald-400 border-emerald-500/30"
                            }`}
                          >
                            {isCheckedOut ? (
                              <>
                                <Camera className="size-3" />
                                <span>Checked out</span>
                              </>
                            ) : isReserved ? (
                              <>
                                <Clock className="size-3" />
                                <span>Reserved</span>
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="size-3" />
                                <span>Returned</span>
                              </>
                            )}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 text-xs">
                          {res.inspection ? (
                            <div className="space-y-0.5">
                              <div className="text-ink-mid font-mono text-[11px] truncate max-w-xs">
                                {res.inspection.inspectorName}
                              </div>
                              <div className="text-ink-muted text-[11px] truncate max-w-xs">
                                {res.inspection.checkoutCondition}
                              </div>
                              {res.inspection.checkinCondition && (
                                <div className="text-ink-emerald-400 text-[11px] truncate max-w-xs">
                                  {res.inspection.checkinCondition}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-ink-muted font-mono text-[11px]">
                              Pending Pre-Inspection
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          {isReserved && checkout && !checkout.open && (
                            <span className="text-[11px] text-ink-muted">{checkout.message}</span>
                          )}
                          {isReserved && checkout?.open && (
                            <button
                              type="button"
                              onClick={() => {
                                setInspectionReservation(res);
                                setInspectionMode("PRE_SHOOT");
                                setIsInspectionDialogOpen(true);
                              }}
                              className="px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500 text-ink-amber-300 hover:text-on-accent border border-amber-500/40 text-xs font-mono font-bold transition-all cursor-pointer"
                            >
                              Check out
                            </button>
                          )}

                          {isCheckedOut && (
                            <button
                              type="button"
                              onClick={() => {
                                setInspectionReservation(res);
                                setInspectionMode("POST_SHOOT");
                                setIsInspectionDialogOpen(true);
                              }}
                              className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500 text-ink-emerald-300 hover:text-on-accent border border-emerald-500/40 text-xs font-mono font-bold transition-all cursor-pointer"
                            >
                              Check in
                            </button>
                          )}

                          {isReturned && (
                            <span className="text-[11px] font-mono text-ink-muted flex items-center justify-end gap-1">
                              <ShieldCheck className="size-3.5 text-ink-emerald-400" />
                              <span>Audit Finalized</span>
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Dialog Modals */}
      {canManage && (
      <GearItemDialog
        isOpen={isItemDialogOpen}
        onClose={() => setIsItemDialogOpen(false)}
        tenantId={tenantId}
        tenantSlug={tenantSlug}
        itemToEdit={itemToEdit}
        showRates={showRates}
        onSuccess={() => router.refresh()}
      />
      )}

      {canManage && (
      <KitBundleDialog
        isOpen={isBundleDialogOpen}
        onClose={() => setIsBundleDialogOpen(false)}
        tenantId={tenantId}
        tenantSlug={tenantSlug}
        availableItems={items}
        bundleToEdit={bundleToEdit}
        showRates={showRates}
        onSuccess={() => router.refresh()}
      />
      )}

      <KitBundleBomViewer
        bundle={inspectingBundle}
        currency={currency}
        showRates={showRates}
        onClose={() => setInspectingBundle(null)}
      />

      <InspectionDialog
        isOpen={isInspectionDialogOpen}
        onClose={() => setIsInspectionDialogOpen(false)}
        tenantId={tenantId}
        tenantSlug={tenantSlug}
        reservation={inspectionReservation}
        mode={inspectionMode}
        inspectorName={inspectorName}
        onSuccess={() => router.refresh()}
      />

      <GearScannerConsole
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        tenantId={tenantId}
        tenantSlug={tenantSlug}
        items={items}
        reservations={reservations}
        canManage={canManage}
        onOpenCheckOut={(res) => {
          setInspectionReservation(res);
          setInspectionMode("PRE_SHOOT");
          setIsInspectionDialogOpen(true);
        }}
        onOpenCheckIn={(res) => {
          setInspectionReservation(res);
          setInspectionMode("POST_SHOOT");
          setIsInspectionDialogOpen(true);
        }}
        onItemUpdated={() => router.refresh()}
      />
      {confirmDialog}
    </div>
  );
}
