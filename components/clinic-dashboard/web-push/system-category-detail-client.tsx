"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, Crown, Plus, Trash2 } from "lucide-react";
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
  renderWebPushTemplate,
  type WebPushVariableButton,
} from "@/lib/domain/web-push/templates";
import {
  createClinicCustomWebPushMessageAction,
  deleteClinicCustomWebPushMessageAction,
  setActiveClinicWebPushMessageAction,
} from "@/app/clinic-dashboard/(dashboard)/web-push/actions";

export interface ClinicWebPushTemplateItem {
  id: string;
  title: string;
  body: string;
  isPlatformDefault: boolean;
  isActive: boolean;
  approvalStatus: string;
}

export function ClinicWebPushCategoryDetailClient({
  clinicName,
  categoryKey,
  categoryTitle,
  buttons,
  templates,
}: {
  clinicName: string;
  categoryKey: string;
  categoryTitle: string;
  buttons: WebPushVariableButton[];
  templates: ClinicWebPushTemplateItem[];
}) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [body, setBody] = React.useState("");
  const [activateNow, setActivateNow] = React.useState(true);
  const [isSaving, setIsSaving] = React.useState(false);
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const platformTemplates = templates.filter((t) => t.isPlatformDefault);
  const customTemplates = templates.filter((t) => !t.isPlatformDefault);
  const hasActiveCustom = customTemplates.some((t) => t.isActive);

  function insertVar(key: string) {
    setBody((prev) => `${prev}${prev && !prev.endsWith(" ") ? " " : ""}{${key}} `);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setIsSaving(true);
    try {
      const res = await createClinicCustomWebPushMessageAction({
        categoryKey,
        title,
        body,
        activateNow,
      });
      if (!res.success) {
        toast.error(res.error || "خطا در ثبت پیام");
        return;
      }
      toast.success("پیام سفارشی وب‌پوش ثبت شد.");
      setModalOpen(false);
      setTitle("");
      setBody("");
      router.refresh();
    } finally {
      setIsSaving(false);
    }
  }

  async function handleSetActive(tpl: ClinicWebPushTemplateItem) {
    setBusyId(tpl.id);
    try {
      const res = await setActiveClinicWebPushMessageAction({
        categoryKey,
        templateId: tpl.id,
        isPlatformDefault: tpl.isPlatformDefault,
      });
      if (!res.success) {
        toast.error(res.error || "خطا در فعال‌سازی");
        return;
      }
      toast.success("قالب فعال به‌روزرسانی شد.");
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(id: string) {
    setBusyId(id);
    try {
      const res = await deleteClinicCustomWebPushMessageAction(id, categoryKey);
      if (!res.success) {
        toast.error(res.error || "خطا در حذف");
        return;
      }
      toast.success("پیام سفارشی حذف شد.");
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  const sampleVars: Record<string, string> = { clinicName };
  for (const b of buttons) sampleVars[b.key] = b.sample || b.label;

  return (
    <div className="mx-auto w-full max-w-4xl space-y-5 pb-24" dir="rtl">
      <div className="flex items-center gap-2 text-sm font-bold">
        <Link
          href="/clinic-dashboard/web-push/system-messages"
          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          <ArrowRight className="size-3.5" />
          وب‌پوش سیستمی
        </Link>
        <span>/</span>
        <span>{categoryTitle}</span>
      </div>

      {platformTemplates.map((tpl) => {
        const active = tpl.isActive && !hasActiveCustom;
        return (
          <Card key={tpl.id} className="border-primary/30 p-4 shadow-xs">
            <CardHeader className="flex-row items-center justify-between p-0 pb-2">
              <div className="flex items-center gap-2">
                <CardTitle className="text-sm font-bold">{tpl.title}</CardTitle>
                <Badge className="gap-1 bg-amber-500/15 text-amber-700 dark:text-amber-300 border-0 text-[10px]">
                  <Crown className="size-3" />
                  قالب آماده ادمین
                </Badge>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={active ? "default" : "secondary"}>
                  {active ? "فعال" : "غیرفعال"}
                </Badge>
                {!active && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busyId === tpl.id}
                    onClick={() => handleSetActive(tpl)}
                    className="h-7 text-xs"
                  >
                    انتخاب
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <p className="rounded-xl bg-muted/40 p-3 text-xs leading-relaxed">
                {renderWebPushTemplate(tpl.body, sampleVars)}
              </p>
            </CardContent>
          </Card>
        );
      })}

      {customTemplates.map((tpl) => (
        <Card key={tpl.id} className="border-border/60 p-4 shadow-xs">
          <CardHeader className="flex-row items-center justify-between p-0 pb-2">
            <div className="flex items-center gap-2">
              <CardTitle className="text-sm font-bold">{tpl.title}</CardTitle>
              <Badge variant="outline" className="text-[10px]">
                {tpl.approvalStatus === "Approved"
                  ? "تایید شده"
                  : tpl.approvalStatus === "Rejected"
                  ? "رد شده"
                  : "در حال بررسی"}
              </Badge>
            </div>
            <div className="flex items-center gap-2">
              <Switch
                checked={tpl.isActive}
                disabled={busyId === tpl.id}
                onCheckedChange={() => handleSetActive(tpl)}
              />
              <Button
                size="icon"
                variant="ghost"
                className="size-8 text-destructive"
                disabled={busyId === tpl.id}
                onClick={() => handleDelete(tpl.id)}
              >
                <Trash2 className="size-3.5" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <p className="rounded-xl bg-muted/40 p-3 text-xs leading-relaxed">
              {renderWebPushTemplate(tpl.body, sampleVars)}
            </p>
          </CardContent>
        </Card>
      ))}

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
        <ResponsiveDialogContent className="sm:max-w-lg">
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>
              افزودن پیام وب‌پوش ({categoryTitle})
            </ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              از دکمه‌های متغیر مجاز این دسته برای ساخت متن پیام استفاده کنید.
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>
          <form onSubmit={handleCreate} className="contents">
            <ResponsiveDialogPanel className="no-scrollbar max-h-[70vh] overflow-y-auto">
              <FieldGroup className="space-y-3">
                <Field>
                  <FieldLabel>عنوان *</FieldLabel>
                  <Input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="مثلاً: تایید نوبت اختصاصی"
                  />
                </Field>

                {buttons.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {buttons.map((b) => (
                      <Button
                        key={b.key}
                        type="button"
                        size="sm"
                        variant="secondary"
                        className="h-7 text-xs"
                        onClick={() => insertVar(b.key)}
                      >
                        + {b.label}
                      </Button>
                    ))}
                  </div>
                )}

                <Field>
                  <FieldLabel>متن پیام *</FieldLabel>
                  <Textarea
                    required
                    rows={3}
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                  />
                </Field>

                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={activateNow}
                    onChange={(e) => setActivateNow(e.target.checked)}
                  />
                  <span>بلافاصله فعال شود</span>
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
              <Button type="submit" disabled={isSaving} className="gap-1.5">
                <CheckCircle2 className="size-4" />
                {isSaving ? "در حال ثبت..." : "ثبت پیام"}
              </Button>
            </ResponsiveDialogFooter>
          </form>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </div>
  );
}
