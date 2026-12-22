"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Plus, Send } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  ResponsiveDialog,
  ResponsiveDialogTrigger,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogDesktopOnly,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogPanel,
  ResponsiveDialogTitle,
} from "@/components/ui/responsive-dialog";
import { formatJalali } from "@/lib/localization/jalali";
import { createBulkWebPushCampaignAction } from "@/app/clinic-dashboard/(dashboard)/web-push/actions";

export interface BulkWebPushCampaignRow {
  id: string;
  title: string;
  messageBody: string;
  targetUrl: string | null;
  scheduledFor: string | null;
  status: string;
  sentCount: number;
  createdAt: string;
}

export function ClinicBulkWebPushClient({
  campaigns,
  approvedTemplates,
}: {
  campaigns: BulkWebPushCampaignRow[];
  approvedTemplates: Array<{ id: string; title: string; body: string }>;
}) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [messageBody, setMessageBody] = React.useState("");
  const [targetUrl, setTargetUrl] = React.useState("/dashboard/inbox");
  const [sendImmediately, setSendImmediately] = React.useState(true);
  const [isSaving, setIsSaving] = React.useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setIsSaving(true);
    try {
      const res = await createBulkWebPushCampaignAction({
        title,
        messageBody,
        targetUrl,
        sendImmediately,
      });
      if (!res.success) {
        toast.error(res.error || "خطا در ثبت کمپین");
        return;
      }
      toast.success(
        sendImmediately ? "کمپین وب‌پوش ارسال شد." : "کمپین زمان‌بندی شد."
      );
      setModalOpen(false);
      setTitle("");
      setMessageBody("");
      router.refresh();
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 pb-24" dir="rtl">
      <div>
        <h1 className="text-xl font-bold tracking-tight">
          پیام‌های انبوه وب‌پوش
        </h1>
        <p className="mt-1 text-xs text-muted-foreground">
          ارسال رایگان و زمان‌بندی‌شده اعلان گروهی به مراجعین کلینیک
        </p>
      </div>

      {campaigns.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="space-y-2 py-14 text-center">
            <Send className="mx-auto size-10 text-muted-foreground/50" />
            <p className="text-sm font-medium">
              هنوز کمپین وب‌پوش انبوهی ثبت نشده است
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {campaigns.map((c) => (
            <Card key={c.id} className="border-border/60 shadow-xs">
              <CardHeader className="flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-bold">{c.title}</CardTitle>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{c.status}</Badge>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {c.sentCount.toLocaleString("fa-IR")} ارسال
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {formatJalali(new Date(c.createdAt))}
                  </span>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-xs leading-relaxed">{c.messageBody}</p>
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
      >
        <Plus className="size-6" />
      </Button>

      <ResponsiveDialog
        open={modalOpen}
        onOpenChange={setModalOpen}
        drawerPosition="bottom"
      >
        <ResponsiveDialogTrigger
          aria-hidden="true"
          className="sr-only"
          tabIndex={-1}
        />
        <ResponsiveDialogContent className="sm:max-w-xl">
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>افزودن پیام انبوه وب‌پوش</ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              از قالب‌های تاییدشده ادمین استفاده کنید یا متن اطلاع‌رسانی خود را بنویسید.
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>
          <form onSubmit={handleCreate} className="contents">
            <ResponsiveDialogPanel className="no-scrollbar max-h-[70vh] overflow-y-auto">
              <FieldGroup className="space-y-3">
                {approvedTemplates.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {approvedTemplates.map((t) => (
                      <Button
                        key={t.id}
                        type="button"
                        size="sm"
                        variant="secondary"
                        className="h-7 text-xs"
                        onClick={() => {
                          setTitle(t.title);
                          setMessageBody(t.body);
                        }}
                      >
                        قالب: {t.title}
                      </Button>
                    ))}
                  </div>
                )}
                <Field>
                  <FieldLabel>عنوان *</FieldLabel>
                  <Input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </Field>
                <Field>
                  <FieldLabel>متن پیام *</FieldLabel>
                  <Textarea
                    required
                    rows={3}
                    value={messageBody}
                    onChange={(e) => setMessageBody(e.target.value)}
                  />
                </Field>
                <Field>
                  <FieldLabel>لینک مقصد در پرتال</FieldLabel>
                  <Input
                    dir="ltr"
                    value={targetUrl}
                    onChange={(e) => setTargetUrl(e.target.value)}
                  />
                </Field>
                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={sendImmediately}
                    onChange={(e) => setSendImmediately(e.target.checked)}
                  />
                  <span>ارسال فوری پس از ثبت</span>
                </label>
              </FieldGroup>
            </ResponsiveDialogPanel>
            <ResponsiveDialogFooter>
              <ResponsiveDialogDesktopOnly>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setModalOpen(false)}
                >
                  انصراف
                </Button>
              </ResponsiveDialogDesktopOnly>
              <Button type="submit" disabled={isSaving}>
                {isSaving ? "در حال ارسال..." : "ثبت و ارسال"}
              </Button>
            </ResponsiveDialogFooter>
          </form>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </div>
  );
}
