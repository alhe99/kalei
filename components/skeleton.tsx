export function Skeleton({ className = "" }: { className?: string }) {
  return <span aria-hidden className={`skel block rounded-xl ${className}`} />;
}

// Reel 9:16 + columna de texto mientras carga un recap.
export function RecapSkeleton() {
  return (
    <div role="status" aria-label="Cargando recap" className="flex w-full flex-col items-center gap-8 lg:flex-row lg:items-center lg:justify-center lg:gap-14">
      <div className="flex h-[80dvh] items-center justify-center lg:h-[88dvh]">
        <div className="skel relative aspect-[9/16] h-full max-h-[88dvh] rounded-[2rem]">
          <div className="absolute inset-x-3 top-3 flex gap-1">
            {Array.from({ length: 6 }).map((_, i) => <span key={i} className="h-1 flex-1 rounded-full bg-white/15" />)}
          </div>
          <div className="absolute inset-x-6 bottom-10 flex flex-col gap-3">
            <span className="h-9 w-4/5 rounded-lg bg-white/10" />
            <span className="h-9 w-3/5 rounded-lg bg-white/10" />
          </div>
        </div>
      </div>
      <div className="flex w-full max-w-md flex-col gap-4">
        <Skeleton className="h-10 w-3/4" />
        <Skeleton className="h-5 w-1/2" />
        <Skeleton className="h-14 w-full rounded-2xl" />
        <Skeleton className="h-40 w-full rounded-3xl" />
      </div>
    </div>
  );
}
