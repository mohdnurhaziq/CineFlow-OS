import { Skeleton } from "@/components/ui/skeleton";

export default function CheckoutLoading() {
  return (
    <div className="min-h-screen bg-page text-ink">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line pb-4">
          <Skeleton className="h-6 w-48 bg-control" />
          <Skeleton className="h-7 w-32 rounded-full bg-amber-500/20" />
        </div>

        {/* 2-Column Checkout Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Order Summary on Left */}
          <div className="lg:col-span-5 space-y-6">
            <div className="p-6 rounded-2xl bg-panel border border-line space-y-4">
              <Skeleton className="h-5 w-32 bg-control" />
              <div className="space-y-3 pt-2">
                <Skeleton className="h-4 w-full bg-hover" />
                <Skeleton className="h-4 w-3/4 bg-hover" />
                <Skeleton className="h-4 w-5/6 bg-hover" />
              </div>
              <div className="border-t border-line pt-4 flex justify-between">
                <Skeleton className="h-6 w-28 bg-control" />
                <Skeleton className="h-6 w-20 bg-amber-500/30" />
              </div>
            </div>
          </div>

          {/* Payment Method Selector on Right */}
          <div className="lg:col-span-7 space-y-6">
            <div className="p-6 rounded-2xl bg-panel border border-line space-y-6">
              <Skeleton className="h-6 w-44 bg-control" />
              <div className="grid grid-cols-3 gap-3">
                <Skeleton className="h-16 rounded-xl bg-hover" />
                <Skeleton className="h-16 rounded-xl bg-hover" />
                <Skeleton className="h-16 rounded-xl bg-hover" />
              </div>
              <Skeleton className="h-48 w-full rounded-xl bg-raised" />
              <Skeleton className="h-12 w-full rounded-xl bg-amber-500/30" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
