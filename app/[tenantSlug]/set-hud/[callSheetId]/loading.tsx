import { Skeleton } from "@/components/ui/skeleton";

export default function SetHudLoading() {
  return (
    <div className="min-h-screen bg-page text-ink">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* On-Set Top Status Bar */}
        <div className="p-6 rounded-2xl bg-panel border border-line flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex gap-2">
              <Skeleton className="h-5 w-28 rounded-full bg-amber-500/20" />
              <Skeleton className="h-5 w-32 rounded-full bg-control" />
            </div>
            <Skeleton className="h-8 w-64 bg-control" />
            <Skeleton className="h-4 w-72 bg-hover" />
          </div>
          <div className="flex gap-3">
            <Skeleton className="h-10 w-36 rounded-lg bg-control" />
            <Skeleton className="h-10 w-36 rounded-lg bg-emerald-500/20" />
          </div>
        </div>

        {/* Solar Ephemeris Engine 5-Pillar Banner Skeleton */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="p-4 rounded-xl bg-raised/80 border border-line space-y-2 text-center">
              <Skeleton className="h-3 w-20 mx-auto bg-control" />
              <Skeleton className="h-6 w-24 mx-auto bg-amber-500/20" />
              <Skeleton className="h-2.5 w-16 mx-auto bg-hover" />
            </div>
          ))}
        </div>

        {/* Shot List Matrix Skeleton */}
        <div className="rounded-2xl bg-panel border border-line p-6 space-y-4">
          <Skeleton className="h-6 w-40 bg-control" />
          <div className="space-y-2">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="p-4 rounded-xl bg-raised/60 border border-line flex justify-between items-center">
                <div className="flex items-center gap-4">
                  <Skeleton className="size-6 rounded-md bg-control" />
                  <Skeleton className="h-5 w-20 bg-control" />
                  <Skeleton className="h-4 w-48 bg-hover" />
                </div>
                <Skeleton className="h-6 w-24 rounded-full bg-control" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
