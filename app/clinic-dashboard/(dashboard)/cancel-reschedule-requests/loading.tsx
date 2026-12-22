import { Skeleton } from "@/components/ui/skeleton";

export default function CancelRescheduleRequestsLoading() {
  return (
    <div className="mx-auto w-full max-w-5xl space-y-4" dir="rtl">
      <Skeleton className="h-8 w-64" />
      <Skeleton className="h-10 w-72 rounded-xl" />
      <Skeleton className="h-32 w-full rounded-2xl" />
      <Skeleton className="h-32 w-full rounded-2xl" />
    </div>
  );
}
