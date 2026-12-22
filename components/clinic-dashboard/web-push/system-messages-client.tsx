"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BellRing, ChevronLeft } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { toggleClinicWebPushCategoryAction } from "@/app/clinic-dashboard/(dashboard)/web-push/actions";

export interface ClinicWebPushCategoryCard {
  key: string;
  title: string;
  description: string | null;
  isEnabled: boolean;
  templatesCount: number;
}

export function ClinicWebPushSystemMessagesClient({
  categories,
}: {
  categories: ClinicWebPushCategoryCard[];
}) {
  const router = useRouter();
  const [busyKey, setBusyKey] = React.useState<string | null>(null);

  async function handleToggle(key: string, nextVal: boolean) {
    setBusyKey(key);
    try {
      const res = await toggleClinicWebPushCategoryAction(key, nextVal);
      if (!res.success) {
        toast.error(res.error || "خطا در تغییر وضعیت");
        return;
      }
      toast.success(nextVal ? "وب‌پوش دسته فعال شد" : "وب‌پوش دسته غیرفعال شد");
      router.refresh();
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6" dir="rtl">
      <div>
        <h1 className="text-xl font-bold tracking-tight">
          پیام‌های سیستمی وب‌پوش
        </h1>
        <p className="mt-1 text-xs text-muted-foreground">
          مدیریت ارسال خودکار وب‌پوش برای رویدادهای کلینیک — با کلیک روی هر دسته قالب آن را انتخاب یا شخصی‌سازی کنید
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((cat) => (
          <Card
            key={cat.key}
            className="border-border/60 shadow-xs transition-colors hover:border-primary/40"
          >
            <CardContent className="flex items-center justify-between gap-3 p-4">
              <Link
                href={`/clinic-dashboard/web-push/system-messages/${encodeURIComponent(
                  cat.key
                )}`}
                className="flex min-w-0 flex-1 items-center gap-3 text-right"
              >
                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <BellRing className="size-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-bold">{cat.title}</div>
                  {cat.description && (
                    <div className="mt-0.5 truncate text-[11px] text-muted-foreground">
                      {cat.description}
                    </div>
                  )}
                </div>
                <ChevronLeft className="size-4 shrink-0 text-muted-foreground" />
              </Link>

              <Switch
                checked={cat.isEnabled}
                disabled={busyKey === cat.key}
                onCheckedChange={(v) => handleToggle(cat.key, Boolean(v))}
              />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
