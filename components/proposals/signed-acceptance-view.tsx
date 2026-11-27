"use client";

import { useEffect } from "react";
import Link from "next/link";
import { CheckCircle2, CreditCard } from "lucide-react";
import confetti from "canvas-confetti";
import { formatStudioDateTime } from "@/lib/slot-time";
import { studioPath } from "@/lib/domain-name";
import { formatMoney } from "@/lib/money";

interface SignedAcceptanceViewProps {
  tenantSlug: string;
  proposalNumber: string;
  title: string;
  signerName: string;
  signedAt?: Date | string | null;
  clientSignature?: string | null;
  depositAmount: number;
  totalPrice: number;
  currency: string;
  invoiceId?: string | null;
  invoiceNumber?: string | null;
  projectId?: string | null;
  projectNumber?: string | null;
  isInitialSigning?: boolean;
}

export function SignedAcceptanceView({
  tenantSlug,
  proposalNumber,
  signerName,
  signedAt,
  clientSignature,
  depositAmount,
  currency,
  invoiceId,
  invoiceNumber,
  projectNumber,
  isInitialSigning = false,
}: SignedAcceptanceViewProps) {

  useEffect(() => {
    if (isInitialSigning) {
      try {
        confetti({
          particleCount: 90,
          spread: 70,
          origin: { y: 0.6 },
          colors: ["#f59e0b", "#10b981", "#ffffff"],
        });
      } catch {
        // Fallback
      }
    }
  }, [isInitialSigning]);

  const signedDateStr = signedAt
    ? formatStudioDateTime(signedAt)
    : "Recently Signed";

  return (
    <div className="rounded-2xl border border-emerald-500/30 bg-panel overflow-hidden shadow-2xl space-y-6 animate-fadeIn">
      {/* Top Banner */}
      <div className="p-8 text-center space-y-3 bg-gradient-to-b from-wash-emerald/20 to-transparent border-b border-emerald-500/20">
        <div className="size-16 rounded-full bg-emerald-500/20 border border-emerald-500 text-ink-emerald-400 flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/20">
          <CheckCircle2 className="size-8" />
        </div>

        <div className="space-y-1">
          <span className="text-[11px] font-mono uppercase tracking-widest text-ink-emerald-400 font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30">
            SIGNED
          </span>
          <h2 className="text-2xl font-bold tracking-tight text-ink">
            Proposal accepted
          </h2>
          <p className="text-xs text-ink-muted max-w-md mx-auto">
            You&apos;ve signed the proposal. The studio has your signed copy, with its terms and payment plan.
          </p>
        </div>
      </div>

      <div className="p-6 space-y-6">
        {/* Execution Metadata Card */}
        <div className="p-4 rounded-xl border border-line bg-raised/60 font-mono text-xs space-y-3">
          <div className="flex justify-between items-center pb-2.5 border-b border-line">
            <span className="text-ink-muted">Proposal:</span>
            <span className="font-bold text-ink-amber-400 tracking-wider">#{proposalNumber}</span>
          </div>

          <div className="flex justify-between items-center">
            <span className="text-ink-muted">Signed by:</span>
            <span className="text-ink font-semibold font-sans">{signerName}</span>
          </div>

          <div className="flex justify-between items-center">
            <span className="text-ink-muted">Signed on:</span>
            <span className="text-ink-mid">{signedDateStr}</span>
          </div>

          {projectNumber && (
            <div className="flex justify-between items-center pt-2.5 border-t border-line">
              <span className="text-ink-muted">Project:</span>
              <span className="font-bold text-ink tracking-wider">#{projectNumber}</span>
            </div>
          )}

          {invoiceNumber && (
            <div className="flex justify-between items-center">
              <span className="text-ink-muted">Deposit invoice:</span>
              <span className="font-bold text-ink-amber-400 tracking-wider">{invoiceNumber}</span>
            </div>
          )}

          <div className="flex justify-between items-center pt-2.5 border-t border-line text-sm">
            <span className="text-ink-mid font-sans font-bold">Deposit due:</span>
            <span className="font-bold text-ink-amber-400 tabular-nums">
              {formatMoney(currency, depositAmount)}
            </span>
          </div>
        </div>

        {/* Digital Signature Preview */}
        {clientSignature && (
          <div data-theme-scope="dark" className="p-4 rounded-xl border border-line bg-page space-y-2">
            <div className="text-[11px] font-mono uppercase tracking-wider text-ink-muted">
              Your signature
            </div>
            <div className="h-24 flex items-center justify-center p-2 rounded-lg bg-raised/40 border border-line">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={clientSignature}
                alt="Digital Signature"
                className="max-h-full max-w-full object-contain filter invert opacity-90"
              />
            </div>
          </div>
        )}

        {/* CTA to Checkout */}
        {invoiceId && (
          <div className="pt-2 space-y-2">
            <Link
              href={studioPath(tenantSlug, `/checkout?invoiceId=${invoiceId}`)}
              className="w-full py-3.5 rounded-lg bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-on-accent font-bold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20"
            >
              <CreditCard className="size-4" />
              Pay the deposit ({formatMoney(currency, depositAmount)})
            </Link>

            <p className="text-[11px] font-mono text-ink-muted text-center">
              By card, QR transfer, or cash at the studio.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
