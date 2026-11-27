"use client";

import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { useEffect } from "react";
import { reloadIfStaleVersion } from "@/lib/stale-version";
import Link from "next/link";
import { AlertTriangle, RefreshCw, Home } from "lucide-react";

export default function SaasError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // A page left open across an update: reload it rather than show an error.
    if (reloadIfStaleVersion(error)) return;
    console.error("SaaS Platform Error:", error);
  }, [error]);

  return (
    <div className="min-h-[70vh] flex items-center justify-center p-6 selection:bg-amber-500/20 selection:text-ink-amber-400">
      <div className="max-w-md w-full text-center space-y-6 p-8 rounded-2xl bg-panel border border-line shadow-xl">
        <div className="size-14 rounded-xl bg-amber-500/10 border border-amber-500/20 text-ink-amber-400 flex items-center justify-center mx-auto">
          <AlertTriangle className="size-7" />
        </div>

        <div className="space-y-2">
          <span className="text-[11px] font-mono uppercase tracking-widest text-ink-amber-400">
            CineFlow OS Notice
          </span>
          <h2 className="text-2xl font-bold tracking-tight text-ink">Temporary Disruption</h2>
          <p className="text-xs text-ink-muted">
            We encountered an unexpected issue while loading the platform. Please retry your request.
          </p>
        </div>

        {error.digest && (
          <div className="p-2.5 rounded bg-raised border border-line text-left">
            <div className="text-[11px] font-mono uppercase text-ink-muted">Digest</div>
            <code className="text-[11px] font-mono text-ink-mid break-all">{error.digest}</code>
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <button
            onClick={() => reset()}
            className={cn(buttonVariants(), "w-full sm:w-auto")}
          >
            <RefreshCw className="size-3.5" />
            Retry
          </button>
          <Link
            href="/"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-raised border border-line text-xs font-medium text-ink-mid hover:text-ink hover:bg-control transition-colors"
          >
            <Home className="size-3.5" />
            Home
          </Link>
        </div>
      </div>
    </div>
  );
}
