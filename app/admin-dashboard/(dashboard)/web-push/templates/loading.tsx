import { Skeleton } from "@/components/ui/skeleton";

export default function AdminWebPushTemplatesLoading() {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-5" dir="rtl">
      <Skeleton className="h-8 w-64" />
      <Skeleton className="h-64 w-full rounded-2xl" />
    </div>
  );
}
