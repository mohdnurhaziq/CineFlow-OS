"use client";

import { brandVars } from "@/lib/theme/brand";

interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  badgeIcon?: string | null;
  description?: string | null;
}

interface CategoryFilterBarProps {
  categories: CategoryItem[];
  selectedCategory: string;
  onSelectCategory: (slug: string) => void;
  brandColor?: string | null;
  counts?: Record<string, number>;
}

export function CategoryFilterBar({
  categories,
  selectedCategory,
  onSelectCategory,
  brandColor,
  counts = {},
}: CategoryFilterBarProps) {
  const activeColor = brandColor || "#f59e0b";

  return (
    <div className="w-full overflow-x-auto pb-2 scrollbar-none">
      <div className="flex items-center gap-2 sm:gap-2.5 min-w-max">
        {/* All Works Tab */}
        <button
          onClick={() => onSelectCategory("all")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all active:scale-[0.97] border ${
            selectedCategory === "all"
              ? "bg-brand text-brand-on shadow-md shadow-amber-500/20"
              : "bg-panel text-ink-muted border-line hover:text-ink hover:border-line-strong"
          }`}
          style={
            selectedCategory === "all"
              ? { ...brandVars(activeColor), borderColor: activeColor }
              : {}
          }
        >
          <span>✨ All Works</span>
          {counts["all"] !== undefined && (
            <span
              className={`text-[11px] font-mono px-1.5 py-0.2 rounded ${
                selectedCategory === "all" ? "bg-scrim/20 text-brand-on font-bold" : "bg-control text-ink-muted"
              }`}
            >
              {counts["all"]}
            </span>
          )}
        </button>

        {/* Dynamic Categories */}
        {categories.map((cat) => {
          const isSelected = selectedCategory === cat.slug;
          // Once counts are known, a category with no works shows 0 rather than no badge.
          const count = counts["all"] !== undefined ? counts[cat.slug] ?? 0 : undefined;

          return (
            <button
              key={cat.id}
              onClick={() => onSelectCategory(cat.slug)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all active:scale-[0.97] border ${
                isSelected
                  ? "bg-brand text-brand-on font-bold shadow-md"
                  : "bg-panel text-ink-muted border-line hover:text-ink hover:border-line-strong"
              }`}
              style={
                isSelected
                  ? {
                      ...brandVars(activeColor),
                      borderColor: activeColor,
                      boxShadow: `0 4px 14px ${activeColor}30`,
                    }
                  : {}
              }
            >
              <span>{cat.badgeIcon || "📁"}</span>
              <span>{cat.name}</span>
              {count !== undefined && (
                <span
                  className={`text-[11px] font-mono px-1.5 py-0.2 rounded ${
                    isSelected
                      ? "bg-scrim/20 text-brand-on font-bold"
                      : count === 0
                        ? "bg-raised text-ink-muted"
                        : "bg-control text-ink-muted"
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
