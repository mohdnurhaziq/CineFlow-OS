"use client";

import { Play, Volume2 } from "lucide-react";
import { useDialog } from "@/lib/use-dialog";
import { DialogCloseButton } from "@/components/ui/dialog-close-button";
import { brandVars } from "@/lib/theme/brand";

export interface VideoItem {
  id: string;
  title: string;
  clientName: string;
  category: string;
  coverImageUrl: string;
  videoEmbedUrl?: string | null;
  discipline: string;
}

interface VideoReelModalProps {
  item: VideoItem | null;
  onClose: () => void;
  brandColor?: string | null;
}

export function VideoReelModal({ item, onClose, brandColor }: VideoReelModalProps) {
  const dialog = useDialog(!!item, onClose);
  if (!item) return null;

  return (
    <div data-theme-scope="dark" className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-scrim/90 backdrop-blur-md animate-fadeIn">
      {/* Click outside to close */}
      <div className="absolute inset-0" onClick={onClose} />

      <div {...dialog} aria-labelledby="video-reel-modal-title" className="relative z-10 max-w-4xl w-full rounded-2xl border border-line bg-panel overflow-hidden shadow-2xl flex flex-col">
        {/* Modal Top Bar */}
        <div className="px-5 py-3.5 border-b border-line flex items-center justify-between bg-panel">
          <div className="flex items-center gap-2">
            <span
              className="text-brand-ink text-xs font-mono font-bold px-2 py-0.5 rounded uppercase"
              style={{
                ...brandVars(brandColor),
                backgroundColor: `${brandVars(brandColor)["--brand"]}20`,
              }}
            >
              {item.category}
            </span>
            <span className="text-xs text-ink-muted font-mono">• Client: {item.clientName}</span>
          </div>

          <DialogCloseButton onClick={onClose} />
        </div>

        {/* 16:9 Cinema Video Container */}
        <div className="relative aspect-video bg-scrim flex items-center justify-center overflow-hidden">
          {item.videoEmbedUrl ? (
            <iframe
              src={item.videoEmbedUrl}
              title={item.title}
              className="w-full h-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <div className="relative w-full h-full flex flex-col items-center justify-center p-8 text-center bg-page">
              {/* Fallback Cinema Mockup */}
              <div className="size-16 rounded-full bg-amber-500/20 border border-amber-500 flex items-center justify-center text-ink-amber-400 mb-4 animate-pulse">
                <Play className="size-8 ml-1" />
              </div>
              <h4 className="text-lg font-bold text-ink tracking-tight">{item.title}</h4>
              <p className="text-xs text-ink-muted mt-1 max-w-md">
                4K Master ProRes Cinema Cut (Color Graded in DaVinci Resolve Studio).
              </p>
              <div className="mt-4 inline-flex items-center gap-2 text-xs font-mono text-ink-muted bg-raised px-3 py-1.5 rounded-lg border border-line">
                <Volume2 className="size-3.5 text-ink-muted" />
                <span>Dolby Atmos 5.1 Master Mix</span>
              </div>
            </div>
          )}
        </div>

        {/* Video Info Footer */}
        <div className="p-4 sm:p-5 border-t border-line bg-panel flex items-center justify-between">
          <div className="space-y-0.5">
            <h3 id="video-reel-modal-title" className="text-sm font-bold text-ink tracking-tight">{item.title}</h3>
          </div>
        </div>
      </div>
    </div>
  );
}
