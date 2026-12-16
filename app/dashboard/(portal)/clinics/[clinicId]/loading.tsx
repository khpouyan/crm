import { Skeleton } from "@/components/ui/skeleton";

export default function ClientClinicDetailLoading() {
  return (
    <div className="space-y-5">
      <Skeleton className="h-5 w-36" />
      <Skeleton className="h-24 w-full rounded-2xl" />
      <Skeleton className="h-10 w-full rounded-xl" />
      <Skeleton className="h-28 w-full rounded-2xl" />
      <Skeleton className="h-24 w-full rounded-2xl" />
    </div>
  );
}
