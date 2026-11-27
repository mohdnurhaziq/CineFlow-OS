"use client";

import { buttonVariants } from "@/components/ui/button";
import { useState, useEffect } from "react";
import { Plus, Edit2, AlertCircle, Loader2 } from "lucide-react";
import { createCampaignCategory, updateCampaignCategory } from "@/lib/actions/admin-services";
import { useDialog } from "@/lib/use-dialog";
import { errorMessageOf } from "@/lib/action-error";
import { DialogCloseButton } from "@/components/ui/dialog-close-button";

export interface CategoryRow {
  id: string;
  name: string;
  slug: string;
  badgeIcon?: string | null;
  description?: string | null;
  sortOrder: number;
  isActive: boolean;
  isProduction?: boolean;
}

interface CategoryDialogProps {
  isOpen: boolean;
  onClose: () => void;
  tenantId: string;
  tenantSlug: string;
  categoryToEdit?: CategoryRow | null;
  onSuccess?: () => void;
}

const EMOJI_PRESETS = ["🎓", "🌙", "💍", "🎬", "📸", "⚡", "🎨", "🏛️", "👑", "✨", "🎥", "💼"];

export function CategoryDialog({
  isOpen,
  onClose,
  tenantId,
  tenantSlug,
  categoryToEdit,
  onSuccess,
}: CategoryDialogProps) {
  const isEditing = !!categoryToEdit;

  const [name, setName] = useState(categoryToEdit?.name || "");
  const [slug, setSlug] = useState(categoryToEdit?.slug || "");
  const [badgeIcon, setBadgeIcon] = useState(categoryToEdit?.badgeIcon || "📸");
  const [description, setDescription] = useState(categoryToEdit?.description || "");
  const [sortOrder, setSortOrder] = useState(categoryToEdit?.sortOrder?.toString() || "0");
  const [isActive, setIsActive] = useState(categoryToEdit?.isActive ?? true);
  const [isProduction, setIsProduction] = useState(categoryToEdit?.isProduction ?? false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (categoryToEdit) {
      setName(categoryToEdit.name);
      setSlug(categoryToEdit.slug);
      setBadgeIcon(categoryToEdit.badgeIcon || "📸");
      setDescription(categoryToEdit.description || "");
      setSortOrder(categoryToEdit.sortOrder.toString());
      setIsActive(categoryToEdit.isActive);
      setIsProduction(categoryToEdit.isProduction ?? false);
    } else {
      setName("");
      setSlug("");
      setBadgeIcon("📸");
      setDescription("");
      setSortOrder("0");
      setIsActive(true);
      setIsProduction(false);
    }
    setErrorMessage(null);
  }, [categoryToEdit, isOpen]);

  const dialog = useDialog(isOpen, onClose);
  if (!isOpen) return null;

  // Auto-generate slug when name changes (only in create mode)
  const handleNameChange = (val: string) => {
    setName(val);
    if (!isEditing) {
      const generated = val
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      setSlug(generated);
      if (
        generated.includes("wedding") ||
        generated.includes("commercial") ||
        generated.includes("event") ||
        generated.includes("film")
      ) {
        setIsProduction(true);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMessage(null);

    const parsedOrder = parseInt(sortOrder, 10);

    try {
      if (isEditing && categoryToEdit) {
        const res = await updateCampaignCategory({
          id: categoryToEdit.id,
          tenantId,
          tenantSlug,
          name,
          slug,
          badgeIcon: badgeIcon || null,
          description: description || null,
          sortOrder: isNaN(parsedOrder) ? 0 : parsedOrder,
          isActive,
          isProduction,
        });

        if (!res.success) {
          setErrorMessage(res.message || "Failed to update category.");
          setIsSubmitting(false);
          return;
        }
      } else {
        const res = await createCampaignCategory({
          tenantId,
          tenantSlug,
          name,
          slug,
          badgeIcon: badgeIcon || null,
          description: description || null,
          sortOrder: isNaN(parsedOrder) ? 0 : parsedOrder,
          isActive,
          isProduction,
        });

        if (!res.success) {
          setErrorMessage(res.message || "Failed to create category.");
          setIsSubmitting(false);
          return;
        }
      }

      onSuccess?.();
      onClose();
    } catch (err) {
      setErrorMessage(errorMessageOf(err) || "An unexpected error occurred.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-scrim/80 backdrop-blur-sm animate-in fade-in-0">
      <div {...dialog} aria-labelledby="category-dialog-title" className="relative w-full max-w-md rounded-2xl border border-line bg-sunken p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-line">
          <div>
            <h3 id="category-dialog-title" className="text-base font-bold text-ink tracking-tight flex items-center gap-2">
              {isEditing ? <Edit2 className="size-4 text-ink-amber-400" /> : <Plus className="size-4 text-ink-amber-400" />}
              <span>{isEditing ? "Edit Campaign Category" : "New Campaign Category"}</span>
            </h3>
            <p className="text-xs text-ink-muted mt-0.5">
              Categories group packages, portfolio showcases, and booking slots
            </p>
          </div>
          <DialogCloseButton onClick={onClose} />
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="space-y-4 pt-4">
          {errorMessage && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-ink-red-400 text-xs flex items-center gap-2">
              <AlertCircle className="size-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div>
            <label className="text-xs font-mono text-ink-muted block mb-1">
              Category Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="e.g. Convocation Specials"
              className="w-full px-3 py-2 rounded-lg bg-raised border border-line-strong text-sm text-ink placeholder-ink-muted focus:outline-none focus:border-amber-500 transition-colors"
            />
          </div>

          <div>
            <label className="text-xs font-mono text-ink-muted block mb-1">
              URL Slug *
            </label>
            <input
              type="text"
              required
              value={slug}
              onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
              placeholder="convocation-specials"
              className="w-full px-3 py-2 rounded-lg bg-raised border border-line-strong text-sm text-ink font-mono placeholder-ink-muted focus:outline-none focus:border-amber-500 transition-colors"
            />
            <p className="text-[11px] text-ink-muted mt-1">Lowercase letters, numbers, and hyphens only</p>
          </div>

          {/* Badge Icon Selector */}
          <div>
            <label className="text-xs font-mono text-ink-muted block mb-1">
              Badge Icon Emoji
            </label>
            <div className="flex flex-wrap gap-1.5 p-2 rounded-lg bg-raised border border-line-strong">
              {EMOJI_PRESETS.map((emoji) => (
                <button
                  type="button"
                  key={emoji}
                  onClick={() => setBadgeIcon(emoji)}
                  className={`size-8 rounded flex items-center justify-center text-lg transition-all ${
                    badgeIcon === emoji
                      ? "bg-amber-500/20 border border-amber-500/40 scale-110"
                      : "hover:bg-control border border-transparent"
                  }`}
                >
                  {emoji}
                </button>
              ))}
              <input
                type="text"
                value={badgeIcon}
                onChange={(e) => setBadgeIcon(e.target.value)}
                placeholder="Custom"
                className="w-16 px-2 py-1 rounded bg-control border border-line-bold text-center text-sm text-ink focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-mono text-ink-muted block mb-1">
                Sort Order
              </label>
              <input
                type="number"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-raised border border-line-strong text-sm text-ink font-mono placeholder-ink-muted focus:outline-none focus:border-amber-500 transition-colors"
              />
            </div>

            <div className="flex flex-col justify-end">
              <label className="flex items-center gap-2 cursor-pointer h-10 px-3 rounded-lg bg-raised border border-line-strong">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="rounded border-line-bold text-ink-amber-500 focus:ring-0"
                />
                <span className="text-xs font-medium text-ink">Active Status</span>
              </label>
            </div>
          </div>

          <div>
            <fieldset className="space-y-1.5">
              <legend className="text-xs font-mono text-ink-muted mb-1">Kind of job</legend>
              <p className="text-[11px] text-ink-muted">Every confirmed booking gets a gallery for its photos. This decides how it is listed.</p>
              <div className="grid sm:grid-cols-2 gap-2">
                {[
                  { value: false, title: "Session", body: "Quick shoots: convocation, portrait, Raya. Listed under Sessions." },
                  { value: true, title: "Production", body: "Weddings, commercial, events. Gets shoot-day planning tools." },
                ].map((opt) => (
                  <label
                    key={opt.title}
                    className={`flex items-start gap-2.5 p-3 rounded-lg bg-raised border cursor-pointer transition-colors ${
                      isProduction === opt.value ? "border-amber-500" : "border-line-strong hover:border-line-bold"
                    }`}
                  >
                    <input
                      type="radio"
                      name="jobKind"
                      checked={isProduction === opt.value}
                      onChange={() => setIsProduction(opt.value)}
                      className="mt-0.5 accent-amber-500"
                    />
                    <span className="text-xs">
                      <span className="font-semibold text-ink block">{opt.title}</span>
                      <span className="text-ink-muted text-[11px] block mt-0.5">{opt.body}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          </div>

          <div>
            <label className="text-xs font-mono text-ink-muted block mb-1">
              Description (Optional)
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief summary of category scope..."
              className="w-full px-3 py-2 rounded-lg bg-raised border border-line-strong text-sm text-ink placeholder-ink-muted focus:outline-none focus:border-amber-500 transition-colors resize-none"
            />
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-line">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-lg text-xs font-mono text-ink-muted hover:text-ink hover:bg-control transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className={buttonVariants()}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <span>{isEditing ? "Update Category" : "Create Category"}</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
