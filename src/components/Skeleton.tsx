export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse bg-bg-elevated rounded ${className}`} />
}

export function CardSkeleton() {
  return (
    <div className="card space-y-3">
      <Skeleton className="h-4 w-2/3" />
      <Skeleton className="h-3 w-1/3" />
      <Skeleton className="h-3 w-1/2" />
    </div>
  )
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-9 w-32 rounded-xl" />
      </div>
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-24 rounded-xl" />
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-8 w-24 rounded-xl" />
      </div>
      <div className="card space-y-2">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-9 w-36" />
        <Skeleton className="h-4 w-28" />
      </div>
      <div className="flex gap-2">
        {[1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-7 w-20 rounded-full" />)}
      </div>
      {[1, 2, 3].map((i) => <CardSkeleton key={i} />)}
    </div>
  )
}

export function MembersSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-7 w-32" />
      <div className="card space-y-3">
        <Skeleton className="h-4 w-16" />
        {[1, 2].map((i) => (
          <div key={i} className="flex items-center justify-between">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-4 w-16" />
          </div>
        ))}
      </div>
    </div>
  )
}

export function FiiSkeleton() {
  return (
    <div className="card space-y-4">
      <Skeleton className="h-5 w-16" />
      {[1, 2, 3].map((i) => <Skeleton key={i} className="h-6 w-full" />)}
    </div>
  )
}

export function HoldingsSkeleton() {
  return (
    <div className="card space-y-4">
      <Skeleton className="h-5 w-24" />
      {[1, 2].map((i) => <Skeleton key={i} className="h-6 w-full" />)}
    </div>
  )
}

export function ProjectionSkeleton() {
  return (
    <div className="card space-y-4">
      <Skeleton className="h-5 w-20" />
      <Skeleton className="h-64 w-full" />
      <Skeleton className="h-20 w-full" />
    </div>
  )
}
