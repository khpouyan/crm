"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { HeartPulse, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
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
import {
  createCareWebPushTemplateAction,
  deleteCareWebPushTemplateAction,
  toggleCareWebPushTemplateAction,
} from "@/app/clinic-dashboard/(dashboard)/web-push/actions";

export interface ClinicCareWebPushRow {
  id: string;
  title: string;
  serviceId: string | null;
  serviceTitle: string | null;
  subServiceId: string | null;
  subServiceTitle: string | null;
  triggerType: string;
  offsetHours: number;
  messageBody: string;
  isActive: boolean;
}

export interface ServiceWithSubServices {
  id: string;
  title: string;
  subServices: Array<{ id: string; title: string }>;
}

export function ClinicCareWebPushClient({
  items,
  services,
}: {
  items: ClinicCareWebPushRow[];
  services: ServiceWithSubServices[];
}) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [serviceId, setServiceId] = React.useState("ALL");
  const [subServiceId, setSubServiceId] = React.useState("ALL");
  const [beforeEnabled, setBeforeEnabled] = React.useState(true);
  const [beforeOffsetHours, setBeforeOffsetHours] = React.useState("3");
  const [beforeMessageBody, setBeforeMessageBody] = React.useState("");
  const [afterEnabled, setAfterEnabled] = React.useState(true);
  const [afterOffsetHours, setAfterOffsetHours] = React.useState("4");
  const [afterMessageBody, setAfterMessageBody] = React.useState("");
  const [isSaving, setIsSaving] = React.useState(false);

  const selectedService = React.useMemo(
    () => services.find((s) => s.id === serviceId) ?? null,
    [services, serviceId]
  );

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setIsSaving(true);
    try {
      const res = await createCareWebPushTemplateAction({
        title,
        serviceId,
        subServiceId,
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
      toast.success("پیام مراقبتی وب‌پوش ثبت شد.");
      setModalOpen(false);
      setTitle("");
      setSubServiceId("ALL");
      setBeforeMessageBody("");
      setAfterMessageBody("");
      router.refresh();
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 pb-24" dir="rtl">
      <div>
        <h1 className="text-xl font-bold tracking-tight">
          پیام‌های مراقبتی وب‌پوش
        </h1>
        <p className="mt-1 text-xs text-muted-foreground">
          ارسال خودکار پوش مراقبتی پیش و پس از ویزیت برای کل سرویس یا یک زیرسرویس خاص
        </p>
      </div>

      {items.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="space-y-2 py-14 text-center">
            <HeartPulse className="mx-auto size-10 text-muted-foreground/50" />
            <p className="text-sm font-medium">
              هنوز پیام مراقبتی وب‌پوش ثبت نشده است
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {items.map((row) => (
            <Card key={row.id} className="border-border/60 shadow-xs">
              <CardHeader className="flex-row items-start justify-between gap-2 pb-2">
                <div>
                  <CardTitle className="text-sm font-bold">{row.title}</CardTitle>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {row.serviceTitle
                      ? row.subServiceTitle
                        ? `${row.serviceTitle} ← ${row.subServiceTitle}`
                        : `${row.serviceTitle} (همه زیرخدمات)`
                      : "همه بخش‌ها"}{" "}
                    •{" "}
                    {row.triggerType === "BEFORE_VISIT"
                      ? `${row.offsetHours.toLocaleString("fa-IR")} ساعت قبل از ویزیت`
                      : `${row.offsetHours.toLocaleString("fa-IR")} ساعت بعد از ویزیت`}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <Badge variant={row.isActive ? "default" : "secondary"}>
                    {row.isActive ? "فعال" : "غیرفعال"}
                  </Badge>
                  <Switch
                    checked={row.isActive}
                    onCheckedChange={async (v) => {
                      await toggleCareWebPushTemplateAction(row.id, Boolean(v));
                      router.refresh();
                    }}
                  />
                  <Button
                    size="icon"
                    variant="ghost"
                    className="size-7 text-destructive"
                    onClick={async () => {
                      await deleteCareWebPushTemplateAction(row.id);
                      router.refresh();
                    }}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <p className="rounded-lg bg-muted/30 p-3 text-xs leading-relaxed">
                  {row.messageBody}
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
            <ResponsiveDialogTitle>افزودن پیام مراقبتی وب‌پوش</ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              سرویس یا زیرسرویس هدف، ساعت ارسال و متن مراقبتی را مشخص کنید.
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>
          <form onSubmit={handleCreate} className="contents">
            <ResponsiveDialogPanel className="no-scrollbar max-h-[70vh] overflow-y-auto">
              <FieldGroup className="space-y-4">
                <Field>
                  <FieldLabel>عنوان *</FieldLabel>
                  <Input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="مثلاً: مراقبت بعد از بوتاکس"
                  />
                </Field>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field>
                    <FieldLabel>بخش / خدمت</FieldLabel>
                    <select
                      value={serviceId}
                      onChange={(e) => {
                        setServiceId(e.target.value);
                        setSubServiceId("ALL");
                      }}
                      className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs"
                    >
                      <option value="ALL">همه بخش‌ها</option>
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
                      disabled={!selectedService}
                      onChange={(e) => setSubServiceId(e.target.value)}
                      className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs disabled:opacity-50"
                    >
                      <option value="ALL">
                        {selectedService
                          ? "همه زیرخدمات این سرویس"
                          : "ابتدا سرویس را انتخاب کنید"}
                      </option>
                      {selectedService?.subServices.map((ss) => (
                        <option key={ss.id} value={ss.id}>
                          {ss.title}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>

                <div className="space-y-2 rounded-xl border bg-muted/20 p-3">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span>پیام قبل از ویزیت</span>
                    <div className="flex items-center gap-1.5">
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
                  <Textarea
                    rows={2}
                    value={beforeMessageBody}
                    onChange={(e) => setBeforeMessageBody(e.target.value)}
                  />
                </div>

                <div className="space-y-2 rounded-xl border bg-muted/20 p-3">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span>پیام بعد از ویزیت</span>
                    <div className="flex items-center gap-1.5">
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
                  <Textarea
                    rows={2}
                    value={afterMessageBody}
                    onChange={(e) => setAfterMessageBody(e.target.value)}
                  />
                </div>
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
                {isSaving ? "در حال ثبت..." : "افزودن"}
              </Button>
            </ResponsiveDialogFooter>
          </form>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </div>
  );
}
