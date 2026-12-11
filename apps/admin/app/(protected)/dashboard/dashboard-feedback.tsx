import { Skeleton } from "@orbit/ui/components/skeleton";
import { Button } from "@orbit/ui/components/button";

export function DashboardFeedback({
  label,
  error,
  retry,
}: {
  label: string;
  error: Error | null;
  retry: () => void;
}) {
  if (error)
    return (
      <div className="space-y-3 rounded-xl border p-4">
        <p role="alert" className="text-sm">
          Couldn’t load {label}. {error.message}
        </p>
        <Button size="sm" variant="outline" onClick={retry}>
          Try again
        </Button>
      </div>
    );
  return (
    <div role="status" className="space-y-3">
      <span className="sr-only">Loading {label}</span>
      <Skeleton className="h-9 w-2/5" />
      <Skeleton className="h-20 w-full" />
    </div>
  );
}
