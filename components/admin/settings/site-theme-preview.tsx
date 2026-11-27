/* eslint-disable @next/next/no-img-element */
import { siteThemeFrom } from "@/lib/theme/choice";
import { brandVars } from "@/lib/theme/brand";

/**
 * A small studio header and button in the chosen website theme, whatever theme the admin is in, so
 * the owner sees their logo and accent colour on it before saving.
 */
export function SiteThemePreview({ theme, name, logoUrl, brandColor }: { theme: "DARK" | "LIGHT"; name: string; logoUrl: string; brandColor: string }) {
  return (
    <div>
      <div data-theme-scope={siteThemeFrom(theme)} aria-hidden="true" className="flex items-center justify-between gap-3 rounded-xl border border-line bg-page p-3">
        <span className="flex min-w-0 items-center gap-2.5">
          {logoUrl ? (
            <img src={logoUrl} alt="" className="size-9 shrink-0 rounded-lg object-contain" />
          ) : (
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg text-sm font-bold bg-brand text-brand-on" style={brandVars(brandColor)}>
              {name.trim().charAt(0).toUpperCase()}
            </span>
          )}
          <span className="truncate text-sm font-semibold text-ink">{name}</span>
        </span>
        <span className="shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold bg-brand text-brand-on" style={brandVars(brandColor)}>
          Book Session
        </span>
      </div>
      <p className="mt-1.5 text-xs text-ink-muted">Check your logo here: a white logo can disappear on a light page.</p>
    </div>
  );
}
