import { Skeleton } from "@/components/ui/skeleton";

export default function AiAssistantLoading() {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 p-4 md:p-0" dir="rtl">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Skeleton className="size-9 rounded-xl" />
          <div className="space-y-1.5">
            <Skeleton className="h-5 w-44" />
            <Skeleton className="h-3.5 w-64" />
          </div>
        </div>
        <Skeleton className="h-8 w-28 rounded-md" />
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-12">
        <Skeleton className="h-[260px] rounded-2xl lg:col-span-5 lg:h-[520px]" />
        <Skeleton className="h-[420px] rounded-2xl lg:col-span-7 lg:h-[520px]" />
      </div>
    </div>
  );
}
