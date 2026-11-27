"use client";

interface StatusLegendBarProps {
  brandColor?: string | null;
}

export function StatusLegendBar({ brandColor }: StatusLegendBarProps) {
  const activeColor = brandColor || "#f59e0b";

  return (
    <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6 py-3 px-4 rounded-xl border border-line bg-panel text-xs font-mono text-ink-mid">
      {/* Available */}
      <div className="flex items-center gap-2">
        <span className="size-3 rounded-md bg-raised border border-line-bold" />
        <span>Available</span>
      </div>

      {/* Your Hold */}
      <div className="flex items-center gap-2">
        <span
          className="size-3 rounded-md border animate-pulse"
          style={{ backgroundColor: activeColor, borderColor: activeColor }}
        />
        <span className="text-ink font-bold">Your Selection</span>
      </div>

      {/* Held by Another */}
      <div className="flex items-center gap-2 text-ink-muted">
        <span className="size-3 rounded-md bg-amber-500/20 border border-amber-500/40 relative overflow-hidden">
          <span className="absolute inset-0 bg-[linear-gradient(45deg,transparent_25%,rgba(245,158,11,0.4)_50%,transparent_75%)] bg-[length:6px_6px]" />
        </span>
        <span>On hold</span>
      </div>

      {/* Booked */}
      <div className="flex items-center gap-2 text-ink-muted">
        <span className="size-3 rounded-md bg-raised border border-line" />
        <span className="line-through">Booked</span>
      </div>

      {/* Blocked */}
      <div className="flex items-center gap-2 text-ink-muted">
        <span className="size-3 rounded-md bg-page border border-dashed border-line-strong" />
        <span>Unavailable</span>
      </div>
    </div>
  );
}
