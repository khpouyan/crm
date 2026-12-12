import { Skeleton } from "@/components/ui/skeleton";

export default function ClinicTicketDetailLoading() {
  return (
    <div className="space-y-6 p-4 md:p-0" dir="rtl">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-9 w-28" />
      </div>
      <Skeleton className="h-28 rounded-xl" />
      <div className="space-y-4">
        <Skeleton className="h-28 w-4/5 rounded-xl" />
        <Skeleton className="ms-auto h-28 w-4/5 rounded-xl" />
      </div>
      <Skeleton className="h-36 rounded-xl" />
    </div>
  );
}
