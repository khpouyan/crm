// components/clinic-dashboard/sms/BulkMessagesClient.tsx
"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Send, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { formatJalali } from "@/lib/localization/jalali";
import { createBulkSmsCampaignAction } from "@/app/clinic-dashboard/(dashboard)/sms/actions";

export interface BulkCampaignRow {
  id: string;
  title: string;
  messageBody: string;
  scheduledFor: string | null;
  status: string;
  createdAt: string;
}

export function BulkMessagesClient({
  campaigns,
}: {
  campaigns: BulkCampaignRow[];
}) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [messageBody, setMessageBody] = React.useState("");
  const [scheduledDate, setScheduledDate] = React.useState("");
  const [scheduledTime, setScheduledTime] = React.useState("");
  const [isSaving, setIsSaving] = React.useState(false);

  const charCount = messageBody.length;
  const partsCount = Math.max(1, Math.ceil((charCount + 6) / 70));

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setIsSaving(true);
    try {
      const combinedSchedule =
        scheduledDate && scheduledTime
          ? `${scheduledDate}T${scheduledTime}`
          : scheduledDate || null;

      const res = await createBulkSmsCampaignAction({
        title: title.trim(),
        messageBody: messageBody.trim(),
        scheduledFor: combinedSchedule,
      });

      if (!res.success) {
        toast.error(res.error || "خطا در ثبت پیامک انبوه");
        return;
      }

      toast.success("پیامک انبوه ثبت شد.");
      setModalOpen(false);
      setTitle("");
      setMessageBody("");
      setScheduledDate("");
      setScheduledTime("");
      router.refresh();
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto w-full pb-24" dir="rtl">
      <div>
        <h1 className="text-xl font-bold tracking-tight">پیام‌های انبوه</h1>
        <p className="text-xs text-muted-foreground mt-1">
          ارسال و زمان‌بندی پیامک انبوه برای مراجعین کلینیک
        </p>
      </div>

      {campaigns.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-14 text-center space-y-2">
            <Send className="size-10 mx-auto text-muted-foreground/50" />
            <p className="text-sm font-medium">
              هنوز پیامک انبوهی ثبت نشده است
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {campaigns.map((c) => (
            <Card key={c.id} className="border-border/60 shadow-xs">
              <CardHeader className="pb-2 flex flex-row items-center justify-between">
                <CardTitle className="text-sm font-bold">{c.title}</CardTitle>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="text-[11px]">
                    {c.status}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    {formatJalali(new Date(c.createdAt))}
                  </span>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-xs leading-relaxed whitespace-pre-wrap">
                  {c.messageBody}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Button
        type="button"
        size="icon"
        onClick={() => setModalOpen(true)}
        className="fixed bottom-6 left-6 z-40 size-13 rounded-full shadow-lg"
        title="افزودن پیامک انبوه"
      >
        <Plus className="size-6" />
      </Button>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-xl rounded-2xl border bg-background p-5 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-base font-bold">افزودن پیامک انبوه</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium">عنوان *</label>
                <Input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="عنوان پیامک انبوه"
                  className="text-xs"
                />
              </div>

              <div className="rounded-xl border bg-muted/20 p-3 space-y-3">
                <div className="text-xs font-semibold">زمان‌بندی پیام</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs">تاریخ ارسال</label>
                    <Input
                      value={scheduledDate}
                      onChange={(e) => setScheduledDate(e.target.value)}
                      placeholder="1405/09/15"
                      className="text-xs bg-background"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs">ساعت ارسال</label>
                    <Input
                      value={scheduledTime}
                      onChange={(e) => setScheduledTime(e.target.value)}
                      placeholder="10:30"
                      className="text-xs bg-background"
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-xl border bg-muted/20 p-3 space-y-2">
                <div className="text-xs font-semibold">محتوای پیام</div>
                <textarea
                  required
                  rows={4}
                  value={messageBody}
                  onChange={(e) => setMessageBody(e.target.value)}
                  placeholder="متن پیام..."
                  className="w-full rounded-lg border border-input bg-background p-2.5 text-xs"
                />
                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>
                    کاراکتر: {charCount.toLocaleString("fa-IR")} | پیام:{" "}
                    {partsCount.toLocaleString("fa-IR")}
                  </span>
                  <span>«لغو11» (۶ کاراکتر) در محاسبه لحاظ می‌شود</span>
                </div>
              </div>

              <Button type="submit" disabled={isSaving} className="w-full text-xs">
                {isSaving ? "در حال افزودن..." : "افزودن"}
              </Button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
