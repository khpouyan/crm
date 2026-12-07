// components/clinic-dashboard/sms/SystemMessagesOverviewClient.tsx
"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, MessageSquare } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { toggleClinicSystemCategoryAction } from "@/app/clinic-dashboard/(dashboard)/sms/actions";
import type { ClinicSystemCategoryCardData } from "./clinic-sms-utils";

export function SystemMessagesOverviewClient({
  categories,
}: {
  categories: ClinicSystemCategoryCardData[];
}) {
  const router = useRouter();
  const [busyKey, setBusyKey] = React.useState<string | null>(null);

  async function handleToggle(
    e: React.MouseEvent,
    key: string,
    nextVal: boolean
  ) {
    e.preventDefault();
    e.stopPropagation();
    setBusyKey(key);
    try {
      const res = await toggleClinicSystemCategoryAction(key, nextVal);
      if (!res.success) {
        toast.error(res.error || "خطا در تغییر وضعیت");
        return;
      }
      toast.success(nextVal ? "پیام سیستمی فعال شد" : "پیام سیستمی غیرفعال شد");
      router.refresh();
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto w-full" dir="rtl">
      <div>
        <h1 className="text-xl font-bold tracking-tight">پیام‌ها</h1>
        <p className="text-xs text-muted-foreground mt-1">
          مدیریت پیام‌های سیستمی کلینیک — با کلیک روی هر مورد وارد جزئیات و پیام‌های آن شوید
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {categories.map((cat) => (
          <Card
            key={cat.key}
            className="border-border/60 shadow-xs hover:border-primary/40 transition-colors"
          >
            <CardContent className="p-4 flex items-center justify-between gap-3">
              <Link
                href={`/clinic-dashboard/sms/system-messages/${encodeURIComponent(
                  cat.key
                )}`}
                className="flex items-center gap-3 flex-1 min-w-0 text-right"
              >
                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <MessageSquare className="size-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-sm truncate">{cat.title}</div>
                  {cat.description && (
                    <div className="text-[11px] text-muted-foreground truncate mt-0.5">
                      {cat.description}
                    </div>
                  )}
                </div>
                <ChevronLeft className="size-4 text-muted-foreground shrink-0" />
              </Link>

              <button
                type="button"
                role="switch"
                aria-checked={cat.isEnabled}
                disabled={busyKey === cat.key}
                onClick={(e) => handleToggle(e, cat.key, !cat.isEnabled)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                  cat.isEnabled ? "bg-primary" : "bg-muted"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block size-5 transform rounded-full bg-background shadow-xs transition-transform ${
                    cat.isEnabled ? "-translate-x-5" : "translate-x-0"
                  }`}
                />
              </button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
