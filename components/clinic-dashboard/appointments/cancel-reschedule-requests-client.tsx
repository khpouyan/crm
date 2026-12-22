"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CalendarX2, CheckCircle2, History, XCircle } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toastManager } from "@/components/ui/toast";
import { formatJalali } from "@/lib/localization/jalali";
import { toPersianDigits } from "@/lib/localization/persian-date";
import {
  approveCancelRequestAction,
  dismissCancelRequestAction,
} from "@/app/clinic-dashboard/(dashboard)/cancel-reschedule-requests/actions";

export interface CancelRequestRow {
  id: string;
  clientName: string;
  phone: string;
  serviceTitle: string;
  dateIso: string;
  startTime: string;
  status: string;
  reason: string | null;
  requestedAtIso: string;
}

export interface RescheduleLogRow {
  id: string;
  title: string;
  body: string;
  oldDate: string;
  oldStartTime: string;
  newDate: string;
  newStartTime: string;
  reason: string | null;
  createdAtIso: string;
}

export function CancelRescheduleRequestsClient({
  cancelRequests,
  rescheduleLogs,
}: {
  cancelRequests: CancelRequestRow[];
  rescheduleLogs: RescheduleLogRow[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();

  function handleApproveCancel(id: string) {
    startTransition(async () => {
      const res = await approveCancelRequestAction(id);
      if (!res.success) {
        toastManager.add({ type: "error", title: "خطا", description: res.error });
        return;
      }
      toastManager.add({ type: "success", title: "نوبت لغو شد" });
      router.refresh();
    });
  }

  function handleDismiss(id: string) {
    startTransition(async () => {
      const res = await dismissCancelRequestAction(id);
      if (!res.success) {
        toastManager.add({ type: "error", title: "خطا", description: res.error });
        return;
      }
      toastManager.add({ type: "success", title: "درخواست لغو رد شد" });
      router.refresh();
    });
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5" dir="rtl">
      <div>
        <h1 className="text-xl font-bold tracking-tight">
          درخواست لغو و جابه‌جایی
        </h1>
        <p className="mt-1 text-xs text-muted-foreground">
          بررسی درخواست‌های لغو ثبت‌شده توسط مراجعین و مشاهده لاگ نوبت‌هایی که خود مراجع جابه‌جا کرده است
        </p>
      </div>

      <Tabs defaultValue="cancel" dir="rtl" className="space-y-4">
        <TabsList className="h-auto w-fit gap-1 bg-muted/60 p-1 [&_[data-slot=tabs-indicator]]:hidden">
          <TabsTrigger
            value="cancel"
            className="gap-1.5 data-[active]:bg-primary data-[active]:text-primary-foreground data-[active]:shadow-xs"
          >
            <CalendarX2 className="size-4" />
            درخواست‌های لغو
            {cancelRequests.length > 0 && (
              <Badge variant="destructive" className="h-4 px-1.5 text-[10px]">
                {cancelRequests.length.toLocaleString("fa-IR")}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger
            value="reschedule"
            className="gap-1.5 data-[active]:bg-primary data-[active]:text-primary-foreground data-[active]:shadow-xs"
          >
            <History className="size-4" />
            لاگ جابه‌جایی‌ها
          </TabsTrigger>
        </TabsList>

        <TabsContent value="cancel" className="space-y-3">
          {cancelRequests.length === 0 ? (
            <Card className="border-dashed shadow-none">
              <CardContent className="py-12 text-center text-xs text-muted-foreground">
                درخواست لغو فعالی وجود ندارد.
              </CardContent>
            </Card>
          ) : (
            cancelRequests.map((row) => (
              <Card key={row.id} className="border-border/80 shadow-none">
                <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold">{row.clientName}</span>
                      <Badge variant="outline">{row.serviceTitle}</Badge>
                      {row.phone && (
                        <span dir="ltr" className="font-mono text-xs text-muted-foreground">
                          {row.phone}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      زمان نوبت: {formatJalali(new Date(row.dateIso))} ساعت{" "}
                      {toPersianDigits(row.startTime)}
                    </p>
                    {row.reason && (
                      <p className="text-xs text-destructive">
                        علت لغو: {row.reason}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={isPending}
                      className="gap-1.5"
                      onClick={() => handleApproveCancel(row.id)}
                    >
                      <CheckCircle2 className="size-3.5" />
                      تایید لغو نوبت
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={isPending}
                      className="gap-1.5"
                      onClick={() => handleDismiss(row.id)}
                    >
                      <XCircle className="size-3.5" />
                      رد درخواست
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="reschedule" className="space-y-3">
          {rescheduleLogs.length === 0 ? (
            <Card className="border-dashed shadow-none">
              <CardContent className="py-12 text-center text-xs text-muted-foreground">
                لاگ جابه‌جایی ثبت نشده است.
              </CardContent>
            </Card>
          ) : (
            rescheduleLogs.map((log) => (
              <Card key={log.id} className="border-border/80 shadow-none">
                <CardContent className="space-y-1.5 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold">{log.title}</span>
                    <span className="text-[11px] text-muted-foreground">
                      {formatJalali(new Date(log.createdAtIso))}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">{log.body}</p>
                  {log.reason && (
                    <p className="text-xs text-foreground">توضیح: {log.reason}</p>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
