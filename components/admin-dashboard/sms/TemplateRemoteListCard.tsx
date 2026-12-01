// components/admin-dashboard/sms/TemplateRemoteListCard.tsx
"use client";

import * as React from "react";
import {
  RefreshCw,
  Pencil,
  Trash2,
  Database,
  CloudOff,
  CheckCircle2,
  Clock,
  XCircle,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  calculatePersianSmsBreakdown,
  type AdminSmsTemplateItem,
  type SmsApprovalStatus,
} from "./types";
import type { TemplateDeleteScope } from "@/app/admin-dashboard/(dashboard)/sms/templates/actions";

interface TemplateRemoteListCardProps {
  templates: AdminSmsTemplateItem[];
  onSyncFromKavenegar: () => Promise<void>;
  onEditTemplate: (tpl: AdminSmsTemplateItem) => void;
  onDeleteTemplate: (
    id: string,
    kavenegarTemplateId?: string | null,
    scope?: TemplateDeleteScope
  ) => Promise<void>;
  isSyncing: boolean;
  deletingId: string | null;
}

function ApprovalBadge({ status }: { status: SmsApprovalStatus }) {
  if (status === "Approved") {
    return (
      <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-0 gap-1 text-[11px]">
        <CheckCircle2 className="size-3" />
        Approved
      </Badge>
    );
  }
  if (status === "Rejected") {
    return (
      <Badge variant="destructive" className="gap-1 text-[11px]">
        <XCircle className="size-3" />
        Rejected
      </Badge>
    );
  }
  return (
    <Badge variant="secondary" className="gap-1 text-[11px]">
      <Clock className="size-3" />
      PendingReview
    </Badge>
  );
}

export function TemplateRemoteListCard({
  templates,
  onSyncFromKavenegar,
  onEditTemplate,
  onDeleteTemplate,
  isSyncing,
  deletingId,
}: TemplateRemoteListCardProps) {
  const [statusFilter, setStatusFilter] = React.useState<
    "ALL" | SmsApprovalStatus
  >("ALL");

  const visible = templates.filter((t) =>
    statusFilter === "ALL" ? true : t.approvalStatus === statusFilter
  );

  return (
    <Card className="border-border/60 shadow-xs">
      <CardHeader className="pb-3 border-b border-border/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <CardTitle className="text-base font-semibold">
            الگوها و وضعیت تایید در کاوه‌نگار ({visible.length.toLocaleString("fa-IR")})
          </CardTitle>
          <CardDescription className="text-xs">
            امکان حذف الگو از کاوه‌نگار یا حذف مستقیم رکورد از دیتابیس محلی
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "ALL" | SmsApprovalStatus)
            }
            className="h-8 rounded-md border border-input bg-background px-2 text-xs"
          >
            <option value="ALL">همه وضعیت‌ها</option>
            <option value="Approved">Approved</option>
            <option value="PendingReview">PendingReview</option>
            <option value="Rejected">Rejected</option>
          </select>

          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={isSyncing}
            onClick={onSyncFromKavenegar}
            className="h-8 text-xs gap-1.5"
          >
            <RefreshCw
              className={`size-3.5 ${isSyncing ? "animate-spin" : ""}`}
            />
            {isSyncing ? "دریافت از کاوه‌نگار..." : "دریافت وضعیت از کاوه‌نگار"}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="pt-4 space-y-3">
        {visible.length === 0 ? (
          <div className="text-xs text-muted-foreground py-8 text-center">
            الگویی یافت نشد.
          </div>
        ) : (
          visible.map((tpl) => {
            const fullText =
              tpl.patternText || tpl.textMessage || tpl.voiceMessage || "";
            const breakdown = calculatePersianSmsBreakdown(fullText);
            const isBusy = deletingId === tpl.id;
            return (
              <div
                key={tpl.id}
                className="rounded-xl border border-border/60 bg-muted/20 p-3.5 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm">{tpl.title}</span>
                    <Badge variant="outline" className="font-mono text-[10px]">
                      {tpl.templateName}
                    </Badge>
                    {tpl.kavenegarTemplateId && (
                      <Badge variant="secondary" className="font-mono text-[10px]">
                        ID: {tpl.kavenegarTemplateId}
                      </Badge>
                    )}
                    <ApprovalBadge status={tpl.approvalStatus} />
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs gap-1"
                      onClick={() => onEditTemplate(tpl)}
                    >
                      <Pencil className="size-3" />
                      ویرایش
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs gap-1 text-destructive hover:text-destructive border-destructive/30"
                      disabled={isBusy}
                      onClick={() =>
                        onDeleteTemplate(
                          tpl.id,
                          tpl.kavenegarTemplateId,
                          "KAVENEGAR"
                        )
                      }
                      title="حذف از کاوه‌نگار و دیتابیس"
                    >
                      <CloudOff className="size-3" />
                      حذف از کاوه‌نگار
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 text-xs gap-1 text-destructive hover:text-destructive"
                      disabled={isBusy}
                      onClick={() =>
                        onDeleteTemplate(tpl.id, tpl.kavenegarTemplateId, "DB")
                      }
                      title="حذف فقط از دیتابیس سیستم"
                    >
                      <Database className="size-3" />
                      حذف از دیتابیس
                      <Trash2 className="size-3" />
                    </Button>
                  </div>
                </div>

                <div className="space-y-1 rounded-lg bg-background border border-border/50 p-2.5 text-xs leading-relaxed">
                  <p>{fullText}</p>
                  {tpl.voiceMessage && tpl.voiceMessage !== fullText && (
                    <p className="text-[11px] text-muted-foreground border-t border-border/40 pt-1">
                      متن صوتی: {tpl.voiceMessage}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                  <span>
                    ارسال:{" "}
                    <strong className="text-foreground">
                      {tpl.sendMethod === 1 ? "پیامک (1)" : "تماس صوتی (2)"}
                    </strong>
                  </span>
                  <span>•</span>
                  <span>
                    فال‌بک:{" "}
                    <strong className="text-foreground">
                      {tpl.fallBackMethod}
                    </strong>
                  </span>
                  <span>•</span>
                  <span>
                    طول:{" "}
                    <strong className="text-foreground">
                      {breakdown.resolvedLength.toLocaleString("fa-IR")} کاراکتر (
                      {breakdown.partsCount.toLocaleString("fa-IR")} پیام)
                    </strong>
                  </span>
                </div>
              </div>
            );
          })
        )}
      </CardContent>
    </Card>
  );
}
