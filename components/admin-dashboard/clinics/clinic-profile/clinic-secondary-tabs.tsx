// components/admin-dashboard/clinic-profile/ClinicSecondaryTabs.tsx
"use client";

import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TabsContent } from "@/components/ui/tabs";
import { formatJalali } from "@/lib/localization/jalali";
import type {
  ClinicTicketSummary,
  ClinicSmsSummary,
  ClinicSubscriptionSummary,
} from "./types";

interface ClinicSecondaryTabsProps {
  tickets: ClinicTicketSummary[];
  smsLogs: ClinicSmsSummary[];
  subscriptions: ClinicSubscriptionSummary[];
}

export function ClinicSecondaryTabs({
  tickets,
  smsLogs,
  subscriptions,
}: ClinicSecondaryTabsProps) {
  return (
    <>
      <TabsContent value="tickets" className="space-y-3">
        {tickets.length === 0 ? (
          <Card className="border-border/60 shadow-xs p-6 text-center text-xs text-muted-foreground">
            تیکتی برای این مرکز ثبت نشده است.
          </Card>
        ) : (
          tickets.map((t) => (
            <Card key={t.id} className="border-border/60 shadow-xs p-4">
              <div className="flex items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-bold text-sm">{t.subject}</div>
                  <div className="text-muted-foreground mt-0.5">
                    واحد: {t.department} • آخرین بروزرسانی:{" "}
                    {formatJalali(new Date(t.updatedAt))}
                  </div>
                </div>
                <Badge variant="outline">{t.status}</Badge>
              </div>
            </Card>
          ))
        )}
      </TabsContent>

      <TabsContent value="logs" className="space-y-3">
        {smsLogs.length === 0 ? (
          <Card className="border-border/60 shadow-xs p-6 text-center text-xs text-muted-foreground">
            گزارش پیامکی برای این مرکز ثبت نشده است.
          </Card>
        ) : (
          smsLogs.map((log) => (
            <Card key={log.id} className="border-border/60 shadow-xs p-4">
              <div className="flex items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-bold">{log.title}</div>
                  <div className="text-muted-foreground mt-0.5 font-mono" dir="ltr">
                    {log.mobileNumber} • {log.partsCount} پیامک
                  </div>
                </div>
                <Badge variant="secondary">{log.status}</Badge>
              </div>
            </Card>
          ))
        )}
      </TabsContent>

      <TabsContent value="payments" className="space-y-3">
        {subscriptions.length === 0 ? (
          <Card className="border-border/60 shadow-xs p-6 text-center text-xs text-muted-foreground">
            سابقه اشتراک و پرداختی برای این مرکز ثبت نشده است.
          </Card>
        ) : (
          subscriptions.map((sub) => (
            <Card key={sub.id} className="border-border/60 shadow-xs p-4">
              <div className="flex items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-bold">{sub.planTitle}</div>
                  <div className="text-muted-foreground mt-0.5">
                    مبلغ: {sub.paidAmount.toLocaleString("fa-IR")} ریال • انقضا:{" "}
                    {formatJalali(new Date(sub.endDate))}
                  </div>
                </div>
                <Badge variant="outline">{sub.status}</Badge>
              </div>
            </Card>
          ))
        )}
      </TabsContent>

      <TabsContent value="discounts">
        <Card className="border-border/60 shadow-xs p-6 text-center text-xs text-muted-foreground">
          مدیریت کدهای تخفیف اختصاصی مرکز در نسخه بعدی فعال می‌شود.
        </Card>
      </TabsContent>
    </>
  );
}
