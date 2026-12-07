// components/admin-dashboard/sms/SmsFallbackAndWebhooks.tsx
"use client";

import * as React from "react";
import { Webhook, ShieldAlert, Plus, Trash2, Save, Send } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { AdminSmsSettingsData, SmsWebhookItem } from "./types";

interface SmsFallbackAndWebhooksProps {
  settings: AdminSmsSettingsData;
  webhooks: SmsWebhookItem[];
  onSaveFallbackAndSecret: (next: {
    defaultSourceType: 0 | 1;
    defaultFallBackMethod: 0 | 1 | 2 | 3;
    webhookSecret: string;
  }) => Promise<void>;
  onUpsertWebhook: (wh: {
    id?: string;
    title: string;
    eventType: string;
    url: string;
    isActive: boolean;
    notes: string;
  }) => Promise<void>;
  onDeleteWebhook: (id: string) => Promise<void>;
  isSaving: boolean;
}

export function SmsFallbackAndWebhooks({
  settings,
  webhooks,
  onSaveFallbackAndSecret,
  onUpsertWebhook,
  onDeleteWebhook,
  isSaving,
}: SmsFallbackAndWebhooksProps) {
  const [defaultSourceType, setDefaultSourceType] = React.useState<0 | 1>(
    settings.defaultSourceType
  );
  const [defaultFallBackMethod, setDefaultFallBackMethod] = React.useState<
    0 | 1 | 2 | 3
  >(settings.defaultFallBackMethod);
  const [webhookSecret, setWebhookSecret] = React.useState(
    settings.webhookSecret || ""
  );

  const [editingId, setEditingId] = React.useState<string | undefined>(undefined);
  const [whTitle, setWhTitle] = React.useState("");
  const [whEventType, setWhEventType] = React.useState("INBOUND_SMS");
  const [whUrl, setWhUrl] = React.useState("");
  const [whNotes, setWhNotes] = React.useState("");
  const [whActive, setWhActive] = React.useState(true);

  React.useEffect(() => {
    setDefaultSourceType(settings.defaultSourceType);
    setDefaultFallBackMethod(settings.defaultFallBackMethod);
    setWebhookSecret(settings.webhookSecret || "");
  }, [
    settings.defaultSourceType,
    settings.defaultFallBackMethod,
    settings.webhookSecret,
  ]);

  async function handleSettingsSubmit(e: React.FormEvent) {
    e.preventDefault();
    await onSaveFallbackAndSecret({
      defaultSourceType,
      defaultFallBackMethod,
      webhookSecret: webhookSecret.trim(),
    });
  }

  async function handleWebhookSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!whTitle.trim() || !whUrl.trim()) return;
    await onUpsertWebhook({
      id: editingId,
      title: whTitle.trim(),
      eventType: whEventType,
      url: whUrl.trim(),
      isActive: whActive,
      notes: whNotes.trim(),
    });
    setEditingId(undefined);
    setWhTitle("");
    setWhUrl("");
    setWhNotes("");
    setWhActive(true);
  }

  function startEditWebhook(item: SmsWebhookItem) {
    setEditingId(item.id);
    setWhTitle(item.title);
    setWhEventType(item.eventType);
    setWhUrl(item.url);
    setWhNotes(item.notes);
    setWhActive(item.isActive);
  }

  return (
    <div className="space-y-6">
      <Card className="border-border/60 shadow-xs">
        <CardHeader className="pb-3 border-b border-border/40">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <ShieldAlert className="size-4 text-primary" />
            تنظیمات فال‌بک (در صورتی که پیام به مخاطب نرسید قدم بعدی چیست؟)
          </CardTitle>
          <CardDescription className="text-xs">
            تعیین رفتار پیش‌فرض سیستم هنگام عدم تحویل پیام و کلید امنیتی وب‌هوک
          </CardDescription>
        </CardHeader>
        <form onSubmit={handleSettingsSubmit}>
          <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium">
                قدم بعدی در صورت نرسیدن پیام (fallBackMethod)
              </label>
              <select
                value={defaultFallBackMethod}
                onChange={(e) =>
                  setDefaultFallBackMethod(Number(e.target.value) as 0 | 1 | 2 | 3)
                }
                className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs"
              >
                <option value={0}>۰ — پیش‌فرض سیستم</option>
                <option value={1}>۱ — ارسال پیامک</option>
                <option value={2}>۲ — برقراری تماس صوتی</option>
                <option value={3}>۳ — غیرفعال</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium">
                نوع منبع پیش‌فرض (sourceType)
              </label>
              <select
                value={defaultSourceType}
                onChange={(e) =>
                  setDefaultSourceType(Number(e.target.value) as 0 | 1)
                }
                className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs"
              >
                <option value={0}>۰ — وب‌سایت</option>
                <option value={1}>۱ — اپلیکیشن موبایل</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium">توکن/سکرت وب‌هوک</label>
              <Input
                dir="ltr"
                value={webhookSecret}
                onChange={(e) => setWebhookSecret(e.target.value)}
                placeholder="optional-webhook-secret"
                className="text-xs font-mono"
              />
            </div>
          </CardContent>
          <CardFooter className="border-t border-border/40 pt-3 flex justify-end">
            <Button type="submit" size="sm" disabled={isSaving} className="gap-1.5 text-xs">
              <Save className="size-3.5" />
              ذخیره تنظیمات فال‌بک
            </Button>
          </CardFooter>
        </form>
      </Card>

      <Card className="border-border/60 shadow-xs">
        <CardHeader className="pb-3 border-b border-border/40">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <Webhook className="size-4 text-primary" />
            وب‌هوک‌های دریافت پیام از کلاینت و وضعیت ارسال
          </CardTitle>
          <CardDescription className="text-xs">
            آدرس وب‌هوک‌ها را برای دریافت پاسخ/پیام کلاینت یا رویدادهای پیامکی اضافه یا ویرایش کنید
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4 pt-4">
          <form
            onSubmit={handleWebhookSubmit}
            className="rounded-xl border border-border/60 bg-muted/20 p-3.5 space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Input
                required
                value={whTitle}
                onChange={(e) => setWhTitle(e.target.value)}
                placeholder="عنوان وب‌هوک (مثلاً: دریافت پاسخ کلاینت)"
                className="text-xs bg-background"
              />
              <select
                value={whEventType}
                onChange={(e) => setWhEventType(e.target.value)}
                className="h-9 rounded-md border border-input bg-background px-2.5 text-xs"
              >
                <option value="INBOUND_SMS">دریافت پیام از کلاینت (INBOUND_SMS)</option>
                <option value="DELIVERY_STATUS">وضعیت تحویل پیام/صوت (DELIVERY_STATUS)</option>
                <option value="FALLBACK_TRIGGERED">اجرای فال‌بک (FALLBACK_TRIGGERED)</option>
              </select>
              <Input
                required
                dir="ltr"
                value={whUrl}
                onChange={(e) => setWhUrl(e.target.value)}
                placeholder="https://example.com/api/webhooks/sms"
                className="text-xs font-mono bg-background"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <Input
                value={whNotes}
                onChange={(e) => setWhNotes(e.target.value)}
                placeholder="توضیح کوتاه (اختیاری)"
                className="text-xs bg-background flex-1 min-w-48"
              />
              <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={whActive}
                  onChange={(e) => setWhActive(e.target.checked)}
                />
                <span>فعال</span>
              </label>
              <Button type="submit" size="sm" disabled={isSaving} className="gap-1 text-xs">
                <Plus className="size-3.5" />
                {editingId ? "به‌روزرسانی وب‌هوک" : "افزودن وب‌هوک"}
              </Button>
            </div>
          </form>

          <div className="space-y-2.5">
            {webhooks.length === 0 ? (
              <div className="text-xs text-muted-foreground py-6 text-center">
                هنوز وب‌هوکی ثبت نشده است.
              </div>
            ) : (
              webhooks.map((wh) => (
                <div
                  key={wh.id}
                  className="rounded-xl border border-border/60 p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold">{wh.title}</span>
                      <Badge variant="outline" className="font-mono text-[10px]">
                        {wh.eventType}
                      </Badge>
                      <Badge variant={wh.isActive ? "default" : "secondary"} className="text-[10px]">
                        {wh.isActive ? "فعال" : "غیرفعال"}
                      </Badge>
                    </div>
                    <div className="font-mono text-[11px] text-muted-foreground truncate" dir="ltr">
                      {wh.url}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs"
                      onClick={() => startEditWebhook(wh)}
                    >
                      ویرایش
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 text-xs text-destructive hover:text-destructive"
                      onClick={() => onDeleteWebhook(wh.id)}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      <Card className="border-border/60 shadow-xs border-dashed">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <Send className="size-4 text-primary" />
            پنل پیامکی انبوه (آماده توسعه در مراحل بعدی)
          </CardTitle>
          <CardDescription className="text-xs">
            مسیر اختصاصی `/admin-dashboard/sms` و مدل‌های دیتابیس برای افزودن کمپین‌های پیامکی انبوه در آینده آماده هستند.
          </CardDescription>
        </CardHeader>
      </Card>
    </div>
  );
}
