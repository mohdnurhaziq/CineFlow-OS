import { Skeleton } from "@/components/ui/skeleton";

export default function VisualizerLoading() {
  return (
    <div className="min-h-screen bg-page text-ink">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Header */}
        <div className="flex justify-between items-center border-b border-line pb-4">
          <div className="space-y-1">
            <Skeleton className="h-7 w-56 bg-control" />
            <Skeleton className="h-4 w-72 bg-hover" />
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-9 w-28 rounded-lg bg-control" />
            <Skeleton className="h-9 w-32 rounded-lg bg-amber-500/20" />
          </div>
        </div>

        {/* Visualizer Canvas & Controls Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8">
            <div className="aspect-[16/10] w-full rounded-2xl bg-raised border border-line flex items-center justify-center p-8">
              <Skeleton className="aspect-[4/3] w-2/3 max-w-md rounded-lg bg-control/80 shadow-2xl" />
            </div>
          </div>
          <div className="lg:col-span-4 space-y-6">
            <div className="p-6 rounded-2xl bg-panel border border-line space-y-5">
              <Skeleton className="h-5 w-36 bg-control" />
              <div className="grid grid-cols-2 gap-2">
                {[1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} className="h-12 rounded-lg bg-hover" />
                ))}
              </div>
              <Skeleton className="h-5 w-32 bg-control pt-2" />
              <div className="grid grid-cols-3 gap-2">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <Skeleton key={i} className="h-10 rounded-lg bg-hover" />
                ))}
              </div>
              <Skeleton className="h-12 w-full rounded-xl bg-amber-500/30 mt-4" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
