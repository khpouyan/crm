import { Skeleton } from "@/components/ui/skeleton";

export default function AdminWebPushCategoriesLoading() {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-5" dir="rtl">
      <Skeleton className="h-8 w-64" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-44 rounded-2xl" />
        ))}
      </div>
    </div>
  );
}
