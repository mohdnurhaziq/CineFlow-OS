"use client";

import { useEffect, useRef, useState } from "react";
import { Play, Eye, Camera, Film } from "lucide-react";
import type { LightboxItem } from "./media-lightbox-modal";
import type { VideoItem } from "./video-reel-modal";
import { categoryName } from "@/lib/bookings/category-name";
import { showcaseCover } from "@/lib/showcase/cover";
import { formatMoney } from "@/lib/money";
import { brandVars } from "@/lib/theme/brand";

export interface ShowcasePortfolioItem {
  id: string;
  category: string;
  title: string;
  clientName: string;
  discipline: string;
  coverImageUrl: string;
  videoEmbedUrl?: string | null;
  galleryImages?: string | null;
  isFeatured?: boolean;
  servicePackage?: {
    id: string;
    name: string;
    discipline: string;
    price: number;
  } | null;
}

interface PortfolioGridProps {
  items: ShowcasePortfolioItem[];
  onOpenLightbox: (item: LightboxItem) => void;
  onOpenVideo: (item: VideoItem) => void;
  brandColor?: string | null;
  /** The studio's categories, to label each card by name rather than its code. */
  categories?: ReadonlyArray<{ slug: string; name: string }>;
  /** The studio's currency, for the attached package's price. */
  currency: string;
}

/**
 * Cover image that falls back to a branded panel when the file is missing, fails to load,
 * or is a 1px placeholder, so a card never shows as an empty black box.
 */
function CoverImage({ src, alt, isVideo, brandColor }: { src: string; alt: string; isVideo: boolean; brandColor: string }) {
  const ref = useRef<HTMLImageElement>(null);
  const [broken, setBroken] = useState(!src);

  const check = (img: HTMLImageElement) => {
    if (img.complete && img.naturalWidth <= 1) setBroken(true);
  };

  // The image may finish loading before hydration, when onLoad has already fired.
  useEffect(() => {
    if (ref.current) check(ref.current);
  }, [src]);

  if (broken) {
    const Icon = isVideo ? Film : Camera;
    return (
      <div
        role="img"
        aria-label={alt}
        data-theme-scope="dark"
        className="w-full h-full flex items-center justify-center"
        style={{
          ...brandVars(brandColor),
          background: `radial-gradient(120% 90% at 30% 20%, ${brandColor}33 0%, transparent 60%), linear-gradient(160deg, #1c1c22 0%, #0c0c0f 100%)`,
        }}
      >
        <Icon className="size-10 opacity-40 text-brand-ink" aria-hidden="true" />
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={ref}
      src={src}
      alt={alt}
      onLoad={(e) => check(e.currentTarget)}
      onError={() => setBroken(true)}
      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
    />
  );
}

export function PortfolioGrid({
  items,
  onOpenLightbox,
  onOpenVideo,
  brandColor,
  categories = [],
  currency,
}: PortfolioGridProps) {
  if (items.length === 0) {
    return (
      <div className="py-16 text-center rounded-2xl border border-line bg-panel space-y-3">
        <Camera className="size-8 mx-auto text-ink-muted" />
        <h4 className="text-base font-bold text-ink">No Portfolio Works in this Category</h4>
        <p className="text-xs text-ink-muted max-w-sm mx-auto">
          The studio is curating new deliverables for this campaign. Check out other categories or explore our service packages below.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
      {items.map((item) => {
        const isVideo = Boolean(item.videoEmbedUrl || item.discipline === "VIDEOGRAPHY");

        return (
          <div
            key={item.id}
            onClick={() => {
              if (isVideo) {
                onOpenVideo(item);
              } else {
                onOpenLightbox(item);
              }
            }}
            className="group relative rounded-xl border border-line bg-panel overflow-hidden cursor-pointer hover:border-line-strong hover:bg-panel transition-all duration-200 active:scale-[0.98] shadow-lg flex flex-col justify-between"
          >
            {/* Image Thumbnail Container */}
            <div data-theme-scope="dark" className="relative aspect-[4/3] bg-raised overflow-hidden">
              <CoverImage
                src={showcaseCover(item.coverImageUrl)}
                alt={item.title}
                isVideo={isVideo}
                brandColor={brandColor || "#f59e0b"}
              />

              {/* Gradient Vignette Overlay */}
              <div className="absolute inset-0 bg-gradient-to-t from-scrim/80 via-scrim/20 to-transparent opacity-80 group-hover:opacity-90 transition-opacity" />

              {/* Discipline / Media Type Badge */}
              <div className="absolute top-3 left-3">
                <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-scrim/60 backdrop-blur-sm border border-ink/10 text-on-media">
                  {isVideo ? <Film className="size-3 text-ink-cyan-400" /> : <Camera className="size-3 text-ink-amber-400" />}
                  <span>{categoryName(categories, item.category)}</span>
                </span>
              </div>

              {/* Center Play/Inspect Overlay */}
              <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                <div
                  className="size-12 rounded-full flex items-center justify-center bg-brand text-brand-on font-bold shadow-xl transition-transform group-hover:scale-110"
                  style={brandVars(brandColor)}
                >
                  {isVideo ? <Play className="size-5 ml-0.5" /> : <Eye className="size-5" />}
                </div>
              </div>

              {/* Bottom Attribution on Image */}
              <div className="absolute bottom-3 left-3 right-3">
                <div className="text-xs font-mono text-ink-mid">Client: {item.clientName}</div>
                <h3 className="text-sm font-bold text-ink tracking-tight line-clamp-1">
                  {item.title}
                </h3>
              </div>
            </div>

            {/* Bottom Card Footer with Package Link if attached */}
            {item.servicePackage && (
              <div className="p-3 border-t border-line/80 bg-panel flex items-center justify-between text-[11px] font-mono text-ink-muted">
                <span className="line-clamp-1">{item.servicePackage.name}</span>
                <span className="text-ink-amber-400 font-bold tabular-nums shrink-0">
                  {formatMoney(currency, item.servicePackage.price)}
                </span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
