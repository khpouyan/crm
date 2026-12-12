import { Skeleton } from "@/components/ui/skeleton";

export default function AdminTicketDetailLoading() {
  return (
    <div className="space-y-6" dir="rtl">
      <Skeleton className="h-9 w-44" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-36 rounded-xl" />
          <Skeleton className="h-44 rounded-xl" />
        </div>
        <Skeleton className="h-72 rounded-xl" />
      </div>
    </div>
  );
}
