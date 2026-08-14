// Reusable skeleton loaders — replace bare "Loading…" text with
// layout-shaped placeholders to avoid layout shift.

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-lg bg-[#181828] ${className}`} />;
}

export function StatSkeleton() {
  return (
    <div className="panel p-5">
      <Skeleton className="h-3 w-20" />
      <Skeleton className="mt-3 h-8 w-16" />
    </div>
  );
}

export function StatRow({ cols = 6 }: { cols?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0,1fr))` }}>
      {Array.from({ length: cols }).map((_, i) => (
        <StatSkeleton key={i} />
      ))}
    </div>
  );
}

export function ListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="panel p-4">
          <div className="flex items-center gap-3">
            <Skeleton className="h-8 w-8 rounded-md" />
            <div className="flex-1">
              <Skeleton className="h-3.5 w-2/5" />
              <Skeleton className="mt-2 h-3 w-1/3" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
