import { Skeleton } from "@/components/ui/skeleton";

export default function ProposalLoading() {
  return (
    <div className="min-h-screen bg-page text-ink">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        {/* Proposal Document Header */}
        <div className="p-8 rounded-2xl bg-panel border border-line space-y-6">
          <div className="flex justify-between items-start">
            <div className="space-y-2">
              <Skeleton className="h-6 w-32 rounded-full bg-amber-500/20" />
              <Skeleton className="h-9 w-64 bg-control" />
              <Skeleton className="h-4 w-40 bg-hover" />
            </div>
            <Skeleton className="size-12 rounded-xl bg-control" />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-line/80">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="space-y-1.5">
                <Skeleton className="h-3 w-16 bg-hover" />
                <Skeleton className="h-4 w-28 bg-control" />
              </div>
            ))}
          </div>
        </div>

        {/* Pricing & Add-on Packages */}
        <div className="p-8 rounded-2xl bg-panel border border-line space-y-4">
          <Skeleton className="h-6 w-44 bg-control" />
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="p-4 rounded-xl bg-raised/60 border border-line flex justify-between items-center">
                <div className="space-y-1">
                  <Skeleton className="h-4 w-40 bg-control" />
                  <Skeleton className="h-3 w-56 bg-hover" />
                </div>
                <Skeleton className="h-5 w-20 bg-control" />
              </div>
            ))}
          </div>
        </div>

        {/* Contract & Canvas Signature Box Skeleton */}
        <div className="p-8 rounded-2xl bg-panel border border-line space-y-4">
          <Skeleton className="h-6 w-48 bg-control" />
          <Skeleton className="h-32 w-full rounded-xl bg-raised" />
          <div className="flex justify-end gap-3 pt-4">
            <Skeleton className="h-10 w-28 rounded-lg bg-control" />
            <Skeleton className="h-10 w-44 rounded-lg bg-amber-500/30" />
          </div>
        </div>
      </div>
    </div>
  );
}
