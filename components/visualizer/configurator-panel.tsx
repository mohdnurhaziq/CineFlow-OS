"use client";

import { useState, type ReactNode } from "react";
import type { MatBoardType } from "@/lib/prints/pricing";
import { matInchesFor } from "@/lib/prints/orientation";
import {
  Image as ImageIcon,
  Maximize,
  Frame,
  Layers,
  Upload,
  Check,
  Sparkles,
} from "lucide-react";
import { formatMoney } from "@/lib/money";

export interface PrintSizeOption {
  id: string;
  code: string;
  name: string;
  widthInches: number;
  heightInches: number;
  basePrice: number;
}

export interface FrameDesignOption {
  id: string;
  name: string;
  material: string;
  moldingWidth: number;
  frameColor: string;
  priceOffset: number;
  isAvailable: boolean;
}

export interface PhotoOption {
  id: string;
  title: string;
  url: string;
  aspectRatio?: number;
}

interface ConfiguratorPanelProps {
  printSizes: PrintSizeOption[];
  frameDesigns: FrameDesignOption[];
  curatedPhotos: PhotoOption[];
  selectedPhoto: PhotoOption;
  selectedPrintSize: PrintSizeOption;
  selectedFrameDesign: FrameDesignOption;
  matBoard: MatBoardType;
  /** The print's real size, following the selected photo's shape. */
  printWidthInches: number;
  printHeightInches: number;
  currency: string;
  /** The studio's mat board price (Tenant.matBoardPrice). */
  matBoardPrice: number;
  totalPrice: number;
  /** Shown under the total, e.g. "Included" or "Upgrade +RM 20" for an included print. */
  priceNote?: ReactNode;
  /** Buttons in the footer (add to cart). None on a preview. */
  footerActions?: ReactNode;
  /** Trying your own photo on the wall; off when ordering from a gallery (only its photos can be printed). */
  allowCustomUpload?: boolean;
  /** Heading over the photo picker. */
  photosHeading?: string;
  onPhotoSelect: (photo: PhotoOption) => void;
  onPrintSizeSelect: (size: PrintSizeOption) => void;
  onFrameDesignSelect: (frame: FrameDesignOption) => void;
  onMatBoardSelect: (mat: MatBoardType) => void;
  onCustomPhotoUpload: (file: File) => void;
}

export function ConfiguratorPanel({
  printSizes,
  frameDesigns,
  curatedPhotos,
  selectedPhoto,
  selectedPrintSize,
  selectedFrameDesign,
  matBoard,
  printWidthInches: printW,
  printHeightInches: printH,
  currency,
  matBoardPrice,
  totalPrice,
  priceNote,
  footerActions,
  allowCustomUpload = true,
  photosHeading = "Studio Masterpiece Presets",
  onPhotoSelect,
  onPrintSizeSelect,
  onFrameDesignSelect,
  onMatBoardSelect,
  onCustomPhotoUpload,
}: ConfiguratorPanelProps) {
  const [activeTab, setActiveTab] = useState<"PHOTO" | "SIZE" | "FRAME" | "MAT">("SIZE");

  const mat = matInchesFor(matBoard, printW, printH);
  const totalW = printW + mat.x * 2 + selectedFrameDesign.moldingWidth * 2;
  const totalH = printH + mat.y * 2 + selectedFrameDesign.moldingWidth * 2;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      onCustomPhotoUpload(e.target.files[0]);
    }
  };

  return (
    <div className="rounded-3xl border border-line bg-sunken shadow-2xl flex flex-col justify-between overflow-hidden">
      {/* Tab Navigation */}
      <div className="flex items-center border-b border-line bg-raised/60 p-1 text-xs font-mono font-medium">
        <button
          type="button"
          onClick={() => setActiveTab("PHOTO")}
          className={`flex-1 py-2.5 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
            activeTab === "PHOTO"
              ? "bg-amber-500/15 text-ink-amber-300 font-bold border border-amber-500/30"
              : "text-ink-muted hover:text-ink"
          }`}
        >
          <ImageIcon className="size-3.5" />
          <span>Artwork</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("SIZE")}
          className={`flex-1 py-2.5 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
            activeTab === "SIZE"
              ? "bg-amber-500/15 text-ink-amber-300 font-bold border border-amber-500/30"
              : "text-ink-muted hover:text-ink"
          }`}
        >
          <Maximize className="size-3.5" />
          <span>Size</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("FRAME")}
          className={`flex-1 py-2.5 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
            activeTab === "FRAME"
              ? "bg-amber-500/15 text-ink-amber-300 font-bold border border-amber-500/30"
              : "text-ink-muted hover:text-ink"
          }`}
        >
          <Frame className="size-3.5" />
          <span>Molding</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("MAT")}
          className={`flex-1 py-2.5 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
            activeTab === "MAT"
              ? "bg-amber-500/15 text-ink-amber-300 font-bold border border-amber-500/30"
              : "text-ink-muted hover:text-ink"
          }`}
        >
          <Layers className="size-3.5" />
          <span>Mat Board</span>
        </button>
      </div>

      {/* Tab Body */}
      <div className="p-5 flex-1 overflow-y-auto max-h-[460px] space-y-4">
        {/* TAB 1: ARTWORK / PHOTO */}
        {activeTab === "PHOTO" && (
          <div className="space-y-4">
            <div>
              <h4 className="text-xs font-mono uppercase tracking-wider text-ink-amber-400 font-semibold mb-2">
                {photosHeading}
              </h4>
              <div className="grid grid-cols-2 gap-2.5">
                {curatedPhotos.map((photo) => (
                  <button
                    key={photo.id}
                    type="button"
                    onClick={() => onPhotoSelect(photo)}
                    className={`relative rounded-xl border overflow-hidden p-1 text-left transition-all cursor-pointer group ${
                      selectedPhoto.id === photo.id
                        ? "border-amber-400 ring-2 ring-amber-500/20 bg-raised"
                        : "border-line hover:border-line-strong bg-page"
                    }`}
                  >
                    <div className="aspect-[4/3] rounded-lg overflow-hidden bg-raised mb-1.5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={photo.url}
                        alt={photo.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                    </div>
                    <div className="px-1 pb-1">
                      <div className="text-[11px] font-medium text-ink truncate">
                        {photo.title}
                      </div>
                    </div>
                    {selectedPhoto.id === photo.id && (
                      <div className="absolute top-2 right-2 p-1 rounded-full bg-amber-500 text-on-accent shadow-md">
                        <Check className="size-2.5 stroke-[3]" />
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Photo Upload */}
            {allowCustomUpload && (
            <div className="pt-2 border-t border-line">
              <label className="text-xs font-mono uppercase tracking-wider text-ink-muted font-semibold block mb-2">
                Upload Custom High-Res Photo
              </label>
              <label className="flex flex-col items-center justify-center p-4 rounded-xl border-2 border-dashed border-line-strong bg-page hover:border-amber-500/50 hover:bg-raised/40 transition-colors cursor-pointer">
                <Upload className="size-5 text-ink-amber-400 mb-1" />
                <span className="text-xs font-medium text-ink">
                  Drop custom photo or browse
                </span>
                <span className="text-[11px] text-ink-muted font-mono mt-0.5">
                  JPEG, PNG, WebP up to 50MB
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>
            )}
          </div>
        )}

        {/* TAB 2: PRINT SIZE */}
        {activeTab === "SIZE" && (
          <div className="space-y-3">
            <div className="text-xs font-mono uppercase tracking-wider text-ink-muted font-semibold">
              Select Archival Print Size
            </div>

            <div className="space-y-2.5">
              {printSizes.map((size) => {
                const isSelected = selectedPrintSize.id === size.id;
                const is16R = size.code.includes("16R");

                return (
                  <button
                    key={size.id}
                    type="button"
                    onClick={() => onPrintSizeSelect(size)}
                    className={`w-full p-3.5 rounded-2xl border text-left flex items-center justify-between transition-all cursor-pointer ${
                      isSelected
                        ? "border-amber-400 bg-amber-500/10 shadow-lg shadow-amber-500/10"
                        : "border-line hover:border-line-strong bg-raised/50"
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-ink font-mono">
                          {size.name}
                        </span>
                        {is16R && (
                          <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-amber-500/20 text-ink-amber-400 border border-amber-500/30 flex items-center gap-1 font-bold">
                            <Sparkles className="size-2.5" />
                            <span>GALLERY BESTSELLER</span>
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-ink-muted font-mono mt-0.5">
                        {size.widthInches}&quot; × {size.heightInches}&quot; Archival Cotton Rag
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="font-bold text-ink-emerald-400 font-mono text-sm">
                        {formatMoney(currency, size.basePrice)}
                      </div>
                      <div className="text-[11px] text-ink-muted font-mono">Base Print</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: FRAME MOLDING */}
        {activeTab === "FRAME" && (
          <div className="space-y-3">
            <div className="text-xs font-mono uppercase tracking-wider text-ink-muted font-semibold">
              Select Custom Frame Molding
            </div>

            <div className="space-y-2.5">
              {frameDesigns.map((frame) => {
                const isSelected = selectedFrameDesign.id === frame.id;

                return (
                  <button
                    key={frame.id}
                    type="button"
                    onClick={() => onFrameDesignSelect(frame)}
                    className={`w-full p-3.5 rounded-2xl border text-left flex items-center justify-between transition-all cursor-pointer ${
                      isSelected
                        ? "border-amber-400 bg-amber-500/10 shadow-lg shadow-amber-500/10"
                        : "border-line hover:border-line-strong bg-raised/50"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="size-9 rounded-xl border border-ink/20 shadow-inner shrink-0"
                        style={{ backgroundColor: frame.frameColor }}
                      />
                      <div>
                        <div className="font-bold text-sm text-ink">{frame.name}</div>
                        <div className="text-xs text-ink-muted font-mono mt-0.5">
                          {frame.material} • {frame.moldingWidth}&quot; Profile
                        </div>
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="font-bold text-ink-amber-400 font-mono text-sm">
                        {frame.priceOffset > 0 ? `+${formatMoney(currency, frame.priceOffset)}` : "Included"}
                      </div>
                      <div className="text-[11px] text-ink-muted font-mono">Frame Markup</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 4: MAT BOARD */}
        {activeTab === "MAT" && (
          <div className="space-y-3">
            <div className="text-xs font-mono uppercase tracking-wider text-ink-muted font-semibold">
              Museum Mat Board Border
            </div>

            <div className="space-y-2.5">
              {/* Option 1: None */}
              <button
                type="button"
                onClick={() => onMatBoardSelect("NONE")}
                className={`w-full p-3.5 rounded-2xl border text-left flex items-center justify-between transition-all cursor-pointer ${
                  matBoard === "NONE"
                    ? "border-amber-400 bg-amber-500/10 shadow-lg shadow-amber-500/10"
                    : "border-line hover:border-line-strong bg-raised/50"
                }`}
              >
                <div>
                  <div className="font-bold text-sm text-ink">Full-Bleed (No Mat)</div>
                  <div className="text-xs text-ink-muted mt-0.5">
                    Print extends directly to inner frame molding edge
                  </div>
                </div>
                <div className="text-right font-mono text-sm font-bold text-ink-muted">
                  +{formatMoney(currency, 0)}
                </div>
              </button>

              {/* Option 2: 2" Archival White */}
              <button
                type="button"
                onClick={() => onMatBoardSelect("WHITE_2INCH")}
                className={`w-full p-3.5 rounded-2xl border text-left flex items-center justify-between transition-all cursor-pointer ${
                  matBoard === "WHITE_2INCH"
                    ? "border-amber-400 bg-amber-500/10 shadow-lg shadow-amber-500/10"
                    : "border-line hover:border-line-strong bg-raised/50"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="size-8 rounded-lg bg-paper border border-line-paper shadow-sm shrink-0" />
                  <div>
                    <div className="font-bold text-sm text-ink">2&quot; Pure Archival White</div>
                    <div className="text-xs text-ink-muted mt-0.5">
                      45° beveled acid-free core — shaped to your photo
                    </div>
                  </div>
                </div>
                <div className="text-right font-mono text-sm font-bold text-ink-amber-400">
                  +{formatMoney(currency, matBoardPrice)}
                </div>
              </button>

              {/* Option 3: 2" Warm Off-White */}
              <button
                type="button"
                onClick={() => onMatBoardSelect("OFFWHITE_2INCH")}
                className={`w-full p-3.5 rounded-2xl border text-left flex items-center justify-between transition-all cursor-pointer ${
                  matBoard === "OFFWHITE_2INCH"
                    ? "border-amber-400 bg-amber-500/10 shadow-lg shadow-amber-500/10"
                    : "border-line hover:border-line-strong bg-raised/50"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="size-8 rounded-lg bg-swatch-offwhite border border-line-paper shadow-sm shrink-0" />
                  <div>
                    <div className="font-bold text-sm text-ink">2&quot; Warm Gallery Off-White</div>
                    <div className="text-xs text-ink-muted mt-0.5">
                      Warm museum matting — shaped to your photo
                    </div>
                  </div>
                </div>
                <div className="text-right font-mono text-sm font-bold text-ink-amber-400">
                  +{formatMoney(currency, matBoardPrice)}
                </div>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Sticky Action Footer */}
      <div className="p-5 border-t border-line bg-page/90 backdrop-blur-md space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[11px] font-mono text-ink-muted uppercase tracking-widest">
              Framed Print Price
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-ink font-mono tracking-tight">
              {formatMoney(currency, totalPrice)}
            </div>
          </div>

          <div className="text-right">
            <div className="text-[11px] font-mono text-ink-muted">
              Exterior Frame Footprint
            </div>
            <div className="text-xs font-mono font-bold text-ink-amber-400">
              {totalW.toFixed(1)}&quot; × {totalH.toFixed(1)}&quot;
            </div>
          </div>
        </div>

        {priceNote ? <div className="text-xs font-mono font-semibold text-ink-amber-300">{priceNote}</div> : null}

        {footerActions}
      </div>
    </div>
  );
}
