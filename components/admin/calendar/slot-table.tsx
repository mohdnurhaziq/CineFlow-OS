"use client";

import { useState } from "react";
import {
  Clock,
  Edit2,
  Trash2,
  Lock,
  Unlock,
  AlertTriangle,
  User,
  Loader2,
  CheckCircle,
  CalendarPlus,
} from "lucide-react";
import {
  deleteBookingSlot,
  toggleBlockBookingSlot,
  batchDeleteBookingSlots,
} from "@/lib/actions/admin-calendar";
import type { BookingSlotRow, CategoryOption } from "./single-slot-dialog";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { formatSlotDate, isSlotInPast } from "@/lib/slot-time";
import { holdIsRunning } from "@/lib/bookings/hold";
import { errorMessageOf } from "@/lib/action-error";
import { formatMoney } from "@/lib/money";

interface SlotTableProps {
  slots: BookingSlotRow[];
  tenantId: string;
  tenantSlug: string;
  currency: string;
  categories: CategoryOption[];
  /** Bookings MANAGE: may select, change, block, release and book slots. Without it the table is read-only. */
  canManage: boolean;
  onEdit: (slot: BookingSlotRow) => void;
  onForceRelease: (slot: BookingSlotRow) => void;
  onBookForCustomer: (slot: BookingSlotRow) => void;
  /** Opens the full booking details for a slot that has a client booking. */
  onViewBooking?: (slot: BookingSlotRow) => void;
  onSuccess: () => void;
}

export function SlotTable({
  slots,
  tenantId,
  tenantSlug,
  currency,
  categories,
  canManage,
  onEdit,
  onForceRelease,
  onBookForCustomer,
  onViewBooking,
  onSuccess,
}: SlotTableProps) {
  const { confirm, confirmDialog } = useConfirm();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isBatchDeleting, setIsBatchDeleting] = useState(false);
  const [togglingBlockId, setTogglingBlockId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const toggleSelect = (id: string) => {
    if (selectedIds.includes(id)) {
      setSelectedIds(selectedIds.filter((item) => item !== id));
    } else {
      setSelectedIds([...selectedIds, id]);
    }
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === slots.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(slots.map((s) => s.id));
    }
  };

  const handleDelete = async (slot: BookingSlotRow) => {
    if (!(await confirm({ title: `Delete the ${slot.startTime} slot on ${formatSlotDate(slot.date, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}?`, confirmLabel: "Delete" }))) return;

    setDeletingId(slot.id);
    setErrorMessage(null);

    try {
      const res = await deleteBookingSlot({
        slotId: slot.id,
        tenantId,
        tenantSlug,
      });

      if (!res.success) {
        setErrorMessage(res.message || "Failed to delete slot.");
      } else {
        setSelectedIds(selectedIds.filter((id) => id !== slot.id));
        onSuccess();
      }
    } catch (err) {
      setErrorMessage(errorMessageOf(err) || "An unexpected error occurred.");
    } finally {
      setDeletingId(null);
    }
  };

  const handleBatchDelete = async () => {
    if (selectedIds.length === 0) return;
    if (!(await confirm({ title: `Delete ${selectedIds.length} slot${selectedIds.length === 1 ? "" : "s"}?`, message: "Slots a client is booked into, or is booking right now, are skipped.", confirmLabel: "Delete" }))) return;

    setIsBatchDeleting(true);
    setErrorMessage(null);

    try {
      const res = await batchDeleteBookingSlots({
        tenantId,
        tenantSlug,
        slotIds: selectedIds,
      });

      if (!res.success) {
        setErrorMessage(res.message || "Failed to batch delete slots.");
      } else {
        setSelectedIds([]);
        onSuccess();
      }
    } catch (err) {
      setErrorMessage(errorMessageOf(err) || "An unexpected error occurred.");
    } finally {
      setIsBatchDeleting(false);
    }
  };

  const handleToggleBlock = async (slot: BookingSlotRow) => {
    setTogglingBlockId(slot.id);
    setErrorMessage(null);

    try {
      const res = await toggleBlockBookingSlot({
        slotId: slot.id,
        tenantId,
        tenantSlug,
      });

      if (!res.success) {
        setErrorMessage(res.message || "Failed to toggle block status.");
      } else {
        onSuccess();
      }
    } catch (err) {
      setErrorMessage(errorMessageOf(err) || "An unexpected error occurred.");
    } finally {
      setTogglingBlockId(null);
    }
  };

  const formatPrice = (val: number) => {
    return formatMoney(currency, val);
  };

  if (slots.length === 0) {
    return (
      <div className="p-8 text-center rounded-2xl border border-line bg-sunken">
        <p className="text-sm text-ink-muted">No calendar booking slots found matching filters.</p>
        <p className="text-xs text-ink-muted mt-1">Use &quot;New Slot&quot; or &quot;Batch Generate&quot; to populate studio availability.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {errorMessage && (
        <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-ink-red-400 text-xs">
          {errorMessage}
        </div>
      )}

      {/* Batch Actions Bar */}
      {canManage && selectedIds.length > 0 && (
        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between animate-in fade-in-0">
          <span className="text-xs font-mono text-ink-amber-300">
            {selectedIds.length} slot(s) selected
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleBatchDelete}
              disabled={isBatchDeleting}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono bg-red-500/20 text-ink-red-400 border border-red-500/30 hover:bg-red-500/30 transition-colors disabled:opacity-50"
            >
              {isBatchDeleting ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Trash2 className="size-3.5" />
              )}
              <span>Delete Selected</span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="text-xs font-mono text-ink-muted hover:text-ink px-2 py-1"
            >
              Deselect All
            </button>
          </div>
        </div>
      )}

      {/* Table Container */}
      <div className="rounded-2xl border border-line bg-sunken overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-ink-mid">
            <thead className="text-[11px] font-mono uppercase bg-raised/60 text-ink-muted border-b border-line">
              <tr>
                <th scope="col" className="px-4 py-3 w-8">
                  {canManage && (
                    <input
                      type="checkbox"
                      checked={selectedIds.length === slots.length && slots.length > 0}
                      onChange={toggleSelectAll}
                      className="rounded border-line-strong bg-raised text-ink-amber-500 focus:ring-0"
                    />
                  )}
                </th>
                <th scope="col" className="px-4 py-3">Date & Time</th>
                <th scope="col" className="px-4 py-3">Category</th>
                <th scope="col" className="px-4 py-3">Pricing</th>
                <th scope="col" className="px-4 py-3">Status / Booking Info</th>
                {/* Actions stay pinned on the right when the table scrolls sideways on phones. */}
                <th scope="col" className="px-4 py-3 text-right sticky right-0 bg-panel">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60 font-mono text-xs">
              {slots.map((slot) => {
                const dateStr = formatSlotDate(slot.date, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
                const categoryObj = categories.find((c) => c.slug === slot.category);
                const isSelected = selectedIds.includes(slot.id);
                // An open slot whose time has passed can't be booked any more.
                const pastOpen = slot.status === "AVAILABLE" && isSlotInPast(slot);
                // Why the slot can't be edited or deleted right now, if it can't.
                const lockedReason = holdIsRunning(slot)
                  ? "A client is booking this time right now"
                  : slot.booking || slot.status === "BOOKED" || slot.status === "PENDING_VERIFICATION"
                    ? "A client is booked into this slot: move the booking instead"
                    : null;

                return (
                  <tr
                    key={slot.id}
                    className={`hover:bg-raised/30 transition-colors ${
                      isSelected ? "bg-amber-500/5" : ""
                    } ${pastOpen ? "opacity-60" : ""}`}
                  >
                    <td className="px-4 py-3">
                      {canManage && (
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelect(slot.id)}
                          className="rounded border-line-strong bg-raised text-ink-amber-500 focus:ring-0"
                        />
                      )}
                    </td>

                    {/* Date & Time */}
                    <td className="px-4 py-3 font-sans">
                      <div className="font-bold text-ink text-xs whitespace-nowrap">{dateStr}</div>
                      <div className="text-[11px] font-mono text-ink-muted mt-0.5 flex items-start gap-1">
                        <Clock className="size-3 mt-0.5 shrink-0 text-ink-amber-400" />
                        <span className="flex flex-wrap gap-x-1">
                          <span className="whitespace-nowrap">{slot.startTime} –</span>
                          <span className="whitespace-nowrap">{slot.endTime}</span>
                        </span>
                      </div>
                    </td>

                    {/* Category */}
                    <td className="px-4 py-3 font-sans whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-control text-ink-mid border border-line-strong">
                        {categoryObj?.badgeIcon ? `${categoryObj.badgeIcon} ` : ""}
                        {categoryObj?.name || slot.category}
                      </span>
                      {slot.campaignTitle && (
                        <div className="text-[11px] text-ink-muted mt-1 truncate max-w-[150px]">
                          {slot.campaignTitle}
                        </div>
                      )}
                    </td>

                    {/* Pricing */}
                    <td className="px-4 py-3">
                      {slot.booking?.moneyHidden ? (
                        // No Invoices access: what was booked, without what the client pays.
                        <div className="text-ink-mid text-xs">{slot.booking.packageName ?? "Booked"}</div>
                      ) : slot.booking && (slot.booking.packageName || slot.booking.sessionPrice != null) ? (
                        // Booked: show what the client is actually paying, not the slot's default rate.
                        <>
                          <div className="text-ink font-medium">
                            {slot.booking.sessionPrice != null ? formatPrice(slot.booking.sessionPrice) : "Price not set"}
                          </div>
                          <div className="text-[11px] text-ink-muted">
                            Dep: {formatPrice(slot.booking.depositAmount ?? 0)}
                            {slot.booking.packageName ? ` · ${slot.booking.packageName}` : ""}
                          </div>
                        </>
                      ) : slot.price > 0 ? (
                        <>
                          <div className="text-ink font-medium">{formatPrice(slot.price)}</div>
                          <div className="text-[11px] text-ink-muted">Dep: {formatPrice(slot.depositRequired)}</div>
                        </>
                      ) : (
                        <>
                          <div className="text-ink-mid text-xs">By package</div>
                          <div className="text-[11px] text-ink-muted">Dep: {formatPrice(slot.depositRequired)} if none</div>
                        </>
                      )}
                    </td>

                    {/* Status Pill & Details */}
                    <td className="px-4 py-3 font-sans">
                      {slot.status === "AVAILABLE" && pastOpen && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-medium bg-control text-ink-muted border border-line-strong">
                          <Clock className="size-3" /> Passed · not booked
                        </span>
                      )}
                      {slot.status === "AVAILABLE" && !pastOpen && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-medium bg-emerald-500/10 text-ink-emerald-400 border border-emerald-500/20">
                          <CheckCircle className="size-3" /> Available
                        </span>
                      )}

                      {slot.status === "HELD" && (
                        <div className="space-y-1">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-amber-500/20 text-ink-amber-300 border border-amber-500/40 animate-pulse">
                            <Clock className="size-3" /> Held in Checkout
                          </span>
                          {canManage && (
                            <button
                              type="button"
                              onClick={() => onForceRelease(slot)}
                              className="block text-[11px] font-mono text-ink-amber-400 hover:underline"
                            >
                              Force release hold
                            </button>
                          )}
                        </div>
                      )}

                      {slot.status === "PENDING_VERIFICATION" && (
                        <div className="space-y-0.5">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-medium bg-blue-500/10 text-ink-blue-400 border border-blue-500/20">
                            Awaiting verification
                          </span>
                          {slot.booking && (
                            <BookingClientLink slot={slot} onViewBooking={onViewBooking} withIcon />
                          )}
                        </div>
                      )}

                      {slot.status === "BOOKED" && (
                        <div className="space-y-0.5">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-medium bg-purple-500/10 text-ink-purple-400 border border-purple-500/20">
                            Booked Session
                          </span>
                          {slot.booking && <BookingClientLink slot={slot} onViewBooking={onViewBooking} />}
                        </div>
                      )}

                      {slot.status === "BLOCKED" && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-medium bg-control text-ink-muted border border-line-strong">
                          <Lock className="size-3" /> Blocked / Blackout
                        </span>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="px-4 py-3 text-right sticky right-0 bg-sunken">
                      {canManage && (
                      <div className="flex items-center justify-end gap-1">
                        {/* Book on behalf of a customer */}
                        {slot.status === "AVAILABLE" && !pastOpen && (
                          <button
                            type="button"
                            onClick={() => onBookForCustomer(slot)}
                            className="p-1.5 rounded-lg text-ink-amber-400 hover:bg-amber-500/20 transition-colors"
                            title="Book for Customer"
                          >
                            <CalendarPlus className="size-3.5" />
                          </button>
                        )}

                        {/* Toggle block/unblock for AVAILABLE and BLOCKED */}
                        {(slot.status === "AVAILABLE" || slot.status === "BLOCKED") && (
                          <button
                            type="button"
                            onClick={() => handleToggleBlock(slot)}
                            disabled={togglingBlockId === slot.id}
                            className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-control transition-colors"
                            title={slot.status === "BLOCKED" ? "Unblock Slot" : "Block Slot"}
                          >
                            {togglingBlockId === slot.id ? (
                              <Loader2 className="size-3.5 animate-spin" />
                            ) : slot.status === "BLOCKED" ? (
                              <Unlock className="size-3.5 text-ink-amber-400" />
                            ) : (
                              <Lock className="size-3.5" />
                            )}
                          </button>
                        )}

                        {/* Force release if held */}
                        {slot.status === "HELD" && (
                          <button
                            type="button"
                            onClick={() => onForceRelease(slot)}
                            className="p-1.5 rounded-lg text-ink-amber-400 hover:bg-amber-500/20 transition-colors"
                            title="Force Release Hold"
                          >
                            <AlertTriangle className="size-3.5" />
                          </button>
                        )}

                        {/* Edit Slot (not while a client is booking or booked into it) */}
                        <button
                          type="button"
                          onClick={() => onEdit(slot)}
                          disabled={!!lockedReason}
                          className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-control transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                          title={lockedReason ?? "Edit Slot"}
                          aria-label={lockedReason ? `Edit Slot: ${lockedReason}` : "Edit Slot"}
                        >
                          <Edit2 className="size-3.5" />
                        </button>

                        {/* Delete Slot (not while a client is booking or booked into it) */}
                        <button
                          type="button"
                          onClick={() => handleDelete(slot)}
                          disabled={deletingId === slot.id || !!lockedReason}
                          className="p-1.5 rounded-lg text-ink-muted hover:text-ink-red-400 hover:bg-red-500/10 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                          title={lockedReason ?? "Delete Slot"}
                          aria-label={lockedReason ? `Delete Slot: ${lockedReason}` : "Delete Slot"}
                        >
                          {deletingId === slot.id ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="size-3.5" />
                          )}
                        </button>
                      </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      {confirmDialog}
    </div>
  );
}

/** Client name on a booked/pending slot; a button that opens the booking when a handler is given. */
function BookingClientLink({
  slot,
  onViewBooking,
  withIcon = false,
}: {
  slot: BookingSlotRow;
  onViewBooking?: (slot: BookingSlotRow) => void;
  withIcon?: boolean;
}) {
  const name = slot.booking?.clientName;
  const content = (
    <>
      {withIcon && <User className="size-3 text-ink-muted" />}
      <span>{name}</span>
    </>
  );
  if (!onViewBooking) {
    return <div className="text-[11px] text-ink-mid font-medium flex items-center gap-1">{content}</div>;
  }
  return (
    <button
      type="button"
      onClick={() => onViewBooking(slot)}
      title="View booking details"
      className="text-[11px] text-ink-soft font-medium flex items-center gap-1 underline decoration-line-bold underline-offset-2 hover:text-ink-amber-400 hover:decoration-amber-400 transition-colors"
    >
      {content}
    </button>
  );
}
