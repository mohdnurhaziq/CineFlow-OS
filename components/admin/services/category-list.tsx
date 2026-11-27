"use client";

import { useState } from "react";
import { Edit2, Trash2, CheckCircle, XCircle, AlertCircle, Loader2 } from "lucide-react";
import { deleteCampaignCategory, toggleCategoryActive } from "@/lib/actions/admin-services";
import type { CategoryRow } from "./category-dialog";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { errorMessageOf } from "@/lib/action-error";

interface CategoryListProps {
  categories: CategoryRow[];
  tenantId: string;
  tenantSlug: string;
  onEdit: (category: CategoryRow) => void;
  onSuccess: () => void;
  /** The setPrices permission: deleting a category. */
  canDelete: boolean;
  /** Services MANAGE: editing a category or switching it on and off. */
  canEdit: boolean;
}

export function CategoryList({
  categories,
  tenantId,
  tenantSlug,
  onEdit,
  onSuccess,
  canDelete,
  canEdit,
}: CategoryListProps) {
  const { confirm, confirmDialog } = useConfirm();
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleDelete = async (cat: CategoryRow) => {
    if (!(await confirm({ title: `Delete "${cat.name}"?`, message: "Clients will no longer see this category.", confirmLabel: "Delete" }))) return;

    setDeletingId(cat.id);
    setErrorMessage(null);

    try {
      const res = await deleteCampaignCategory({
        id: cat.id,
        tenantId,
        tenantSlug,
      });

      if (!res.success) {
        setErrorMessage(res.message || "Failed to delete category.");
      } else {
        onSuccess();
      }
    } catch (err) {
      setErrorMessage(errorMessageOf(err) || "An unexpected error occurred.");
    } finally {
      setDeletingId(null);
    }
  };

  const handleToggleActive = async (cat: CategoryRow) => {
    try {
      await toggleCategoryActive({
        id: cat.id,
        tenantId,
        tenantSlug,
        isActive: !cat.isActive,
      });
      onSuccess();
    } catch (err) {
      setErrorMessage(errorMessageOf(err) || "Failed to toggle active status.");
    }
  };

  if (categories.length === 0) {
    return (
      <div className="p-8 text-center rounded-2xl border border-line bg-sunken">
        <p className="text-sm text-ink-muted">No campaign categories configured yet.</p>
        <p className="text-xs text-ink-muted mt-1">Create categories to organize your service offerings.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {errorMessage && (
        <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-ink-red-400 text-xs flex items-center gap-2">
          <AlertCircle className="size-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      <div className="rounded-2xl border border-line bg-sunken overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-ink-mid">
            <thead className="text-[11px] font-mono uppercase bg-raised/60 text-ink-muted border-b border-line">
              <tr>
                <th scope="col" className="px-4 py-3">Category</th>
                <th scope="col" className="px-4 py-3">Slug</th>
                <th scope="col" className="px-4 py-3">Description</th>
                <th scope="col" className="px-4 py-3 text-center">Sort Order</th>
                <th scope="col" className="px-4 py-3 text-center">Status</th>
                <th scope="col" className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60">
              {categories.map((cat) => (
                <tr key={cat.id} className="hover:bg-raised/30 transition-colors">
                  <td className="px-4 py-3 font-medium text-ink flex items-center gap-2">
                    <span className="text-base">{cat.badgeIcon || "📸"}</span>
                    <span>{cat.name}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[11px] font-mono border ${
                        cat.isProduction ? "bg-amber-500/10 text-ink-amber-400 border-amber-500/25" : "bg-control text-ink-muted border-line-strong"
                      }`}
                    >
                      {cat.isProduction ? "Production" : "Session"}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-ink-amber-400/90">
                    {cat.slug}
                  </td>
                  <td className="px-4 py-3 text-xs text-ink-muted max-w-xs truncate">
                    {cat.description || "—"}
                  </td>
                  <td className="px-4 py-3 text-center font-mono text-xs text-ink-muted">
                    {cat.sortOrder}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <button
                      type="button"
                      disabled={!canEdit}
                      onClick={() => handleToggleActive(cat)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono transition-colors"
                    >
                      {cat.isActive ? (
                        <span className="text-ink-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full flex items-center gap-1">
                          <CheckCircle className="size-3" /> Active
                        </span>
                      ) : (
                        <span className="text-ink-muted bg-control border border-line-strong px-2 py-0.5 rounded-full flex items-center gap-1">
                          <XCircle className="size-3" /> Inactive
                        </span>
                      )}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-1">
                      {canEdit && (
                      <button
                        type="button"
                        onClick={() => onEdit(cat)}
                        className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-control transition-colors"
                        title="Edit Category"
                      >
                        <Edit2 className="size-3.5" />
                      </button>
                      )}
                      {canDelete && (
                      <button
                        type="button"
                        onClick={() => handleDelete(cat)}
                        disabled={deletingId === cat.id}
                        className="p-1.5 rounded-lg text-ink-muted hover:text-ink-red-400 hover:bg-red-500/10 transition-colors disabled:opacity-50"
                        title="Delete Category"
                      >
                        {deletingId === cat.id ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="size-3.5" />
                        )}
                      </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {confirmDialog}
    </div>
  );
}
