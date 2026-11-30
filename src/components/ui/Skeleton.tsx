import { cn } from '@/lib/utils';

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn('skeleton h-4 w-full', className)} />;
}

export function PageSkeleton({ label = 'Đang tải…' }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" className="mx-auto max-w-5xl space-y-4 p-6">
      <span className="sr-only">{label}</span>
      <Skeleton className="h-8 w-1/3" />
      <Skeleton className="h-32" />
      <Skeleton className="h-32" />
    </div>
  );
}
