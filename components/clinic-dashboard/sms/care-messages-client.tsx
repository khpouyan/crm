// components/clinic-dashboard/sms/CareMessagesClient.tsx
"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { HeartPulse, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  createCareSmsTemplateAction,
  deleteCareSmsTemplateAction,
  toggleCareSmsTemplateAction,
} from "@/app/clinic-dashboard/(dashboard)/sms/actions";

export interface CareMessageRow {
  id: string;
  title: string;
  serviceId: string | null;
  serviceTitle: string | null;
  triggerType: string;
  offsetHours: number;
  messageBody: string;
  isActive: boolean;
}

export function CareMessagesClient({
  careMessages,
  services,
}: {
  careMessages: CareMessageRow[];
  services: Array<{ id: string; title: string }>;
}) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [serviceId, setServiceId] = React.useState("ALL");
  const [beforeEnabled, setBeforeEnabled] = React.useState(true);
  const [beforeOffsetHours, setBeforeOffsetHours] = React.useState("3");
  const [beforeMessageBody, setBeforeMessageBody] = React.useState("");
  const [afterEnabled, setAfterEnabled] = React.useState(true);
  const [afterOffsetHours, setAfterOffsetHours] = React.useState("4");
  const [afterMessageBody, setAfterMessageBody] = React.useState("");
  const [isSaving, setIsSaving] = React.useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setIsSaving(true);
    try {
      const res = await createCareSmsTemplateAction({
        title: title.trim(),
        serviceId,
        beforeEnabled,
        beforeOffsetHours: Number(beforeOffsetHours) || 3,
        beforeMessageBody,
        afterEnabled,
        afterOffsetHours: Number(afterOffsetHours) || 4,
        afterMessageBody,
      });

      if (!res.success) {
        toast.error(res.error || "خطا در ثبت پیام مراقبتی");
        return;
      }

      toast.success("پیام مراقبتی ثبت شد.");
      setModalOpen(false);
      setTitle("");
      setBeforeMessageBody("");
      setAfterMessageBody("");
      router.refresh();
    } finally {
      setIsSaving(false);
    }
  }

  async function handleToggle(row: CareMessageRow) {
    const res = await toggleCareSmsTemplateAction(row.id, !row.isActive);
    if (!res.success) {
      toast.error(res.error || "خطا در تغییر وضعیت");
      return;
    }
    router.refresh();
  }

  async function handleDelete(id: string) {
    const res = await deleteCareSmsTemplateAction(id);
    if (!res.success) {
      toast.error(res.error || "خطا در حذف");
      return;
    }
    toast.success("پیام مراقبتی حذف شد.");
    router.refresh();
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto w-full pb-24" dir="rtl">
      <div>
        <h1 className="text-xl font-bold tracking-tight">پیام‌های مراقبتی</h1>
        <p className="text-xs text-muted-foreground mt-1">
          ارسال خودکار پیام مراقبتی پیش و پس از ویزیت برای خدمات کلینیک
        </p>
      </div>

      {careMessages.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-14 text-center space-y-2">
            <HeartPulse className="size-10 mx-auto text-muted-foreground/50" />
            <p className="text-sm font-medium">
              هنوز پیام مراقبتی ثبت نشده است
            </p>
            <p className="text-xs text-muted-foreground">
              با دکمه «+» در پایین صفحه پیام مراقبتی قبل یا بعد از ویزیت بسازید.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {careMessages.map((item) => (
            <Card key={item.id} className="border-border/60 shadow-xs">
              <CardHeader className="pb-2 flex flex-row items-start justify-between gap-2">
                <div>
                  <CardTitle className="text-sm font-bold">{item.title}</CardTitle>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {item.serviceTitle || "همه بخش‌ها"} •{" "}
                    {item.triggerType === "BEFORE_VISIT"
                      ? `${item.offsetHours.toLocaleString("fa-IR")} ساعت قبل از ویزیت`
                      : `${item.offsetHours.toLocaleString("fa-IR")} ساعت بعد از ویزیت`}
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <Badge
                    variant={item.isActive ? "default" : "secondary"}
                    className="text-[10px]"
                  >
                    {item.isActive ? "فعال" : "غیرفعال"}
                  </Badge>
                  <button
                    type="button"
                    onClick={() => handleToggle(item)}
                    className="text-xs underline text-muted-foreground hover:text-foreground"
                  >
                    تغییر
                  </button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    onClick={() => handleDelete(item.id)}
                    className="size-7 text-destructive hover:text-destructive"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-xs rounded-lg bg-muted/30 p-3 leading-relaxed">
                  {item.messageBody}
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
        title="افزودن پیام مراقبتی"
      >
        <Plus className="size-6" />
      </Button>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-xl rounded-2xl border bg-background p-5 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-base font-bold">افزودن پیام‌های مراقبتی</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">عنوان *</label>
                  <Input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="مثلاً: مراقبت بعد از بوتاکس"
                    className="text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium">بخش / خدمت</label>
                  <select
                    value={serviceId}
                    onChange={(e) => setServiceId(e.target.value)}
                    className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs"
                  >
                    <option value="ALL">همه بخش‌ها</option>
                    {services.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="rounded-xl border bg-muted/20 p-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">پیام قبل از ویزیت</span>
                  <div className="flex items-center gap-1.5 text-xs">
                    <Input
                      type="number"
                      min={1}
                      value={beforeOffsetHours}
                      onChange={(e) => setBeforeOffsetHours(e.target.value)}
                      className="h-7 w-16 text-xs"
                    />
                    <span>ساعت قبل</span>
                    <input
                      type="checkbox"
                      checked={beforeEnabled}
                      onChange={(e) => setBeforeEnabled(e.target.checked)}
                    />
                  </div>
                </div>
                <textarea
                  rows={2}
                  value={beforeMessageBody}
                  onChange={(e) => setBeforeMessageBody(e.target.value)}
                  placeholder="متن پیام قبل از ویزیت..."
                  className="w-full rounded-lg border border-input bg-background p-2.5 text-xs"
                />
              </div>

              <div className="rounded-xl border bg-muted/20 p-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">پیام بعد از ویزیت</span>
                  <div className="flex items-center gap-1.5 text-xs">
                    <Input
                      type="number"
                      min={1}
                      value={afterOffsetHours}
                      onChange={(e) => setAfterOffsetHours(e.target.value)}
                      className="h-7 w-16 text-xs"
                    />
                    <span>ساعت بعد</span>
                    <input
                      type="checkbox"
                      checked={afterEnabled}
                      onChange={(e) => setAfterEnabled(e.target.checked)}
                    />
                  </div>
                </div>
                <textarea
                  rows={2}
                  value={afterMessageBody}
                  onChange={(e) => setAfterMessageBody(e.target.value)}
                  placeholder="متن پیام بعد از ویزیت..."
                  className="w-full rounded-lg border border-input bg-background p-2.5 text-xs"
                />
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
