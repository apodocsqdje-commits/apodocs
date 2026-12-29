export default function DocumentCardSkeleton() {
  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white/95 p-5 shadow-2xs flex flex-col justify-between gap-4 h-full animate-pulse">
      <div>
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-1.5">
            <div className="h-5 w-12 bg-slate-200 rounded" />
            <div className="h-4 w-24 bg-slate-100 rounded" />
          </div>
          <div className="flex items-center gap-1.5">
            <div className="h-5 w-14 bg-slate-200 rounded-full" />
            <div className="h-5 w-14 bg-slate-100 rounded" />
          </div>
        </div>

        <div className="space-y-2 mb-3">
          <div className="h-4 bg-slate-200 rounded w-5/6" />
          <div className="h-4 bg-slate-100 rounded w-2/3" />
        </div>

        <div className="h-3 bg-slate-100 rounded w-1/2 mb-3" />
        <div className="h-6 w-40 bg-slate-100 rounded-lg" />
      </div>

      <div className="pt-3.5 border-t border-slate-100 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <div className="h-3 w-28 bg-slate-100 rounded" />
          <div className="h-5 w-14 bg-slate-100 rounded" />
        </div>
        <div className="flex items-center justify-between">
          <div className="h-8 w-24 bg-slate-200 rounded-xl" />
          <div className="flex items-center gap-1.5">
            <div className="h-7 w-14 bg-slate-100 rounded-lg" />
            <div className="h-7 w-14 bg-slate-100 rounded-lg" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function DocumentGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
      {Array.from({ length: count }).map((_, i) => (
        <DocumentCardSkeleton key={i} />
      ))}
    </div>
  );
}
