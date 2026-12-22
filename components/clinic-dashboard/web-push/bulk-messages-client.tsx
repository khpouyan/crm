"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Plus, Send, Trash2 } from "lucide-react";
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
import {
  createBulkWebPushCampaignAction,
  deleteBulkWebPushCampaignAction,
  sendBulkWebPushCampaignAction,
  type BulkTargetMode,
} from "@/app/clinic-dashboard/(dashboard)/web-push/actions";

export interface BulkWebPushCampaignRow {
  id: string;
  title: string;
  messageBody: string;
  targetUrl: string | null;
  scheduledFor: string | null;
  audienceLabel: string;
  status: string;
  sentCount: number;
  createdAt: string;
}

const STATUS_LABELS: Record<string, string> = {
  DRAFT: "پیش‌نویس / قالب آماده",
  SCHEDULED: "زمان‌بندی‌شده",
  SENT: "ارسال‌شده",
  CANCELED: "لغوشده",
};

export function ClinicBulkWebPushClient({
  campaigns,
  approvedTemplates,
  services,
  clients,
}: {
  campaigns: BulkWebPushCampaignRow[];
  approvedTemplates: Array<{ id: string; title: string; body: string }>;
  services: Array<{
    id: string;
    title: string;
    subServices: Array<{ id: string; title: string }>;
  }>;
  clients: Array<{ id: string; name: string; phone: string }>;
}) {
  const router = useRouter();
  const [createOpen, setCreateOpen] = React.useState(false);
  const [confirmTarget, setConfirmTarget] =
    React.useState<BulkWebPushCampaignRow | null>(null);

  const [title, setTitle] = React.useState("");
  const [messageBody, setMessageBody] = React.useState("");
  const [targetUrl, setTargetUrl] = React.useState("/dashboard/inbox");
  const [targetMode, setTargetMode] = React.useState<BulkTargetMode>("ALL");
  const [serviceId, setServiceId] = React.useState("");
  const [subServiceId, setSubServiceId] = React.useState("ALL");
  const [selectedClientIds, setSelectedClientIds] = React.useState<string[]>(
    []
  );
  const [isSaving, setIsSaving] = React.useState(false);
  const [isSending, setIsSending] = React.useState(false);

  const activeService = React.useMemo(
    () => services.find((s) => s.id === serviceId) ?? null,
    [services, serviceId]
  );

  function toggleClient(id: string) {
    setSelectedClientIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function handleCreateDraft(e: React.FormEvent) {
    e.preventDefault();
    if (targetMode === "SERVICE" && !serviceId) {
      toast.error("لطفاً سرویس هدف را انتخاب کنید.");
      return;
    }
    if (targetMode === "SELECTED_CLIENTS" && selectedClientIds.length === 0) {
      toast.error("حداقل یک مراجع را انتخاب کنید.");
      return;
    }

    setIsSaving(true);
    try {
      const res = await createBulkWebPushCampaignAction({
        title,
        messageBody,
        targetUrl,
        targetFilters: {
          mode: targetMode,
          serviceId: targetMode === "SERVICE" ? serviceId : null,
          subServiceId: targetMode === "SERVICE" ? subServiceId : null,
          clientIds:
            targetMode === "SELECTED_CLIENTS" ? selectedClientIds : [],
        },
      });
      if (!res.success) {
        toast.error(res.error || "خطا در ساخت قالب کمپین");
        return;
      }
      toast.success("قالب کمپین ساخته شد. اکنون می‌توانید آن را ارسال کنید.");
      setCreateOpen(false);
      setTitle("");
      setMessageBody("");
      setSelectedClientIds([]);
      router.refresh();
    } finally {
      setIsSaving(false);
    }
  }

  async function handleConfirmSend() {
    if (!confirmTarget) return;
    setIsSending(true);
    try {
      const res = await sendBulkWebPushCampaignAction(confirmTarget.id);
      if (!res.success) {
        toast.error(res.error || "ارسال کمپین ناموفق بود");
        return;
      }
      toast.success(
        `کمپین برای ${(res.sentCount ?? 0).toLocaleString("fa-IR")} مراجع ارسال شد.`
      );
      setConfirmTarget(null);
      router.refresh();
    } finally {
      setIsSending(false);
    }
  }

  async function handleDelete(id: string) {
    const res = await deleteBulkWebPushCampaignAction(id);
    if (!res.success) {
      toast.error(res.error || "خطا در حذف کمپین");
      return;
    }
    toast.success("کمپین حذف شد.");
    router.refresh();
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 pb-24" dir="rtl">
      <div>
        <h1 className="text-xl font-bold tracking-tight">
          پیام‌های انبوه وب‌پوش
        </h1>
        <p className="mt-1 text-xs text-muted-foreground">
          ابتدا قالب کمپین و مخاطبان را بسازید؛ سپس با تاییدیه نهایی ارسال کنید.
        </p>
      </div>

      {campaigns.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="space-y-2 py-14 text-center">
            <Send className="mx-auto size-10 text-muted-foreground/50" />
            <p className="text-sm font-medium">
              هنوز قالب کمپین وب‌پوشی ساخته نشده است
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {campaigns.map((c) => (
            <Card key={c.id} className="border-border/60 shadow-xs">
              <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 pb-2">
                <div className="space-y-1">
                  <CardTitle className="text-sm font-bold">{c.title}</CardTitle>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                    <span>مخاطبان: {c.audienceLabel}</span>
                    <span>•</span>
                    <span>{formatJalali(new Date(c.createdAt))}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Badge
                    variant={c.status === "SENT" ? "default" : "secondary"}
                  >
                    {STATUS_LABELS[c.status] ?? c.status}
                  </Badge>
                  {c.status === "SENT" && (
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {c.sentCount.toLocaleString("fa-IR")} ارسال
                    </span>
                  )}
                  {c.status !== "SENT" && (
                    <Button
                      size="sm"
                      className="h-8 gap-1.5 text-xs"
                      onClick={() => setConfirmTarget(c)}
                    >
                      <Send className="size-3.5" />
                      ارسال
                    </Button>
                  )}
                  <Button
                    size="icon"
                    variant="ghost"
                    className="size-8 text-destructive"
                    onClick={() => handleDelete(c.id)}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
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
        onClick={() => setCreateOpen(true)}
        className="fixed bottom-6 left-6 z-40 size-13 rounded-full shadow-lg"
        title="ساخت قالب کمپین"
      >
        <Plus className="size-6" />
      </Button>

      <ResponsiveDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        drawerPosition="bottom"
      >
        <ResponsiveDialogTrigger
          aria-hidden="true"
          className="sr-only"
          tabIndex={-1}
        />
        <ResponsiveDialogContent className="sm:max-w-xl">
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>ساخت قالب کمپین وب‌پوش</ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              کمپین ابتدا در حالت پیش‌نویس ذخیره می‌شود و پس از تایید شما ارسال خواهد شد.
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>
          <form onSubmit={handleCreateDraft} className="contents">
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
                  <FieldLabel>عنوان کمپین *</FieldLabel>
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

                <Field>
                  <FieldLabel>مخاطبان هدف</FieldLabel>
                  <select
                    value={targetMode}
                    onChange={(e) =>
                      setTargetMode(e.target.value as BulkTargetMode)
                    }
                    className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs"
                  >
                    <option value="ALL">همه مراجعین کلینیک</option>
                    <option value="SERVICE">مراجعین یک سرویس یا زیرسرویس</option>
                    <option value="SELECTED_CLIENTS">انتخاب دستی مراجعین</option>
                  </select>
                </Field>

                {targetMode === "SERVICE" && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Field>
                      <FieldLabel>سرویس *</FieldLabel>
                      <select
                        value={serviceId}
                        onChange={(e) => {
                          setServiceId(e.target.value);
                          setSubServiceId("ALL");
                        }}
                        className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs"
                      >
                        <option value="">انتخاب سرویس</option>
                        {services.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.title}
                          </option>
                        ))}
                      </select>
                    </Field>

                    <Field>
                      <FieldLabel>زیرسرویس</FieldLabel>
                      <select
                        value={subServiceId}
                        disabled={!activeService}
                        onChange={(e) => setSubServiceId(e.target.value)}
                        className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs disabled:opacity-50"
                      >
                        <option value="ALL">همه زیرخدمات</option>
                        {activeService?.subServices.map((ss) => (
                          <option key={ss.id} value={ss.id}>
                            {ss.title}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>
                )}

                {targetMode === "SELECTED_CLIENTS" && (
                  <div className="max-h-40 space-y-1.5 overflow-y-auto rounded-xl border p-2.5">
                    {clients.map((cl) => (
                      <label
                        key={cl.id}
                        className="flex cursor-pointer items-center justify-between text-xs"
                      >
                        <span>
                          {cl.name}{" "}
                          {cl.phone ? (
                            <span className="text-muted-foreground" dir="ltr">
                              ({cl.phone})
                            </span>
                          ) : null}
                        </span>
                        <input
                          type="checkbox"
                          checked={selectedClientIds.includes(cl.id)}
                          onChange={() => toggleClient(cl.id)}
                        />
                      </label>
                    ))}
                  </div>
                )}
              </FieldGroup>
            </ResponsiveDialogPanel>
            <ResponsiveDialogFooter>
              <ResponsiveDialogDesktopOnly>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCreateOpen(false)}
                >
                  انصراف
                </Button>
              </ResponsiveDialogDesktopOnly>
              <Button type="submit" disabled={isSaving}>
                {isSaving ? "در حال ذخیره..." : "ذخیره قالب کمپین"}
              </Button>
            </ResponsiveDialogFooter>
          </form>
        </ResponsiveDialogContent>
      </ResponsiveDialog>

      <ResponsiveDialog
        open={Boolean(confirmTarget)}
        onOpenChange={(open) => {
          if (!open && !isSending) setConfirmTarget(null);
        }}
        drawerPosition="bottom"
      >
        <ResponsiveDialogTrigger
          aria-hidden="true"
          className="sr-only"
          tabIndex={-1}
        />
        <ResponsiveDialogContent>
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>تایید ارسال کمپین وب‌پوش</ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              آیا از ارسال کمپین «{confirmTarget?.title}» به «{confirmTarget?.audienceLabel}» مطمئن هستید؟
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>
          <ResponsiveDialogPanel>
            <p className="rounded-xl bg-muted/40 p-3 text-xs leading-relaxed">
              {confirmTarget?.messageBody}
            </p>
          </ResponsiveDialogPanel>
          <ResponsiveDialogFooter>
            <ResponsiveDialogDesktopOnly>
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmTarget(null)}
                disabled={isSending}
              >
                انصراف
              </Button>
            </ResponsiveDialogDesktopOnly>
            <Button
              type="button"
              className="gap-1.5"
              disabled={isSending}
              onClick={handleConfirmSend}
            >
              <CheckCircle2 className="size-4" />
              {isSending ? "در حال ارسال..." : "تایید و ارسال نهایی"}
            </Button>
          </ResponsiveDialogFooter>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </div>
  );
}
