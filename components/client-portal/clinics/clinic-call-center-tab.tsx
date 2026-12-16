"use client";

import {
  PhoneCall,
  PhoneIncoming,
  PhoneMissed,
  PhoneOutgoing,
  PlayCircle,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatJalali } from "@/lib/localization/jalali";
import { toPersianDigits } from "@/lib/localization/persian-date";

export interface ClinicCallLogItem {
  id: string;
  direction: string;
  phoneNumber: string;
  durationSeconds: number;
  status: string;
  summary: string | null;
  recordingUrl: string | null;
  calledAtIso: string;
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  if (m === 0) return `${toPersianDigits(String(s))} ثانیه`;
  return `${toPersianDigits(String(m))} دقیقه و ${toPersianDigits(String(s))} ثانیه`;
}

export function ClinicCallCenterTab({
  logs,
}: {
  logs: ClinicCallLogItem[];
}) {
  if (logs.length === 0) {
    return (
      <Card className="border-dashed border-border shadow-none">
        <CardContent className="flex flex-col items-center justify-center gap-2 py-12 text-center">
          <PhoneCall className="size-8 text-muted-foreground/60" />
          <p className="text-sm text-muted-foreground">
            هنوز تماسی در گزارش کال‌سنتر برای شما ثبت نشده است.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-2.5">
      {logs.map((log) => {
        const isMissed = log.status === "MISSED";
        const isInbound = log.direction === "INBOUND";
        return (
          <Card key={log.id} className="border-border/80 shadow-none">
            <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <div
                  className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${
                    isMissed
                      ? "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                      : "bg-primary/10 text-primary"
                  }`}
                >
                  {isMissed ? (
                    <PhoneMissed className="size-4" />
                  ) : isInbound ? (
                    <PhoneIncoming className="size-4" />
                  ) : (
                    <PhoneOutgoing className="size-4" />
                  )}
                </div>

                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold">
                      {isInbound ? "تماس ورودی" : "تماس خروجی از کلینیک"}
                    </span>
                    <Badge variant={isMissed ? "destructive" : "secondary"}>
                      {isMissed
                        ? "بی‌پاسخ"
                        : log.status === "VOICEMAIL"
                        ? "پیام صوتی"
                        : "پاسخ‌داده‌شده"}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {formatJalali(new Date(log.calledAtIso), { weekday: true })} •{" "}
                    مدت: {formatDuration(log.durationSeconds)}
                  </p>
                  {log.summary && (
                    <p className="pt-0.5 text-xs text-foreground">{log.summary}</p>
                  )}
                </div>
              </div>

              {log.recordingUrl && (
                <a
                  href={log.recordingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-input bg-background px-3 text-xs font-medium transition-colors hover:bg-accent"
                >
                  <PlayCircle className="size-4 text-primary" />
                  شنیدن مکالمه
                </a>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
