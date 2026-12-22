"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Crown,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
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
  updateClinicCustomWebPushMessageAction,
} from "@/app/clinic-dashboard/(dashboard)/web-push/actions";

export interface ClinicWebPushTemplateItem {
  id: string;
  title: string;
  body: string;
  isPlatformDefault: boolean;
  isActive: boolean;
  approvalStatus: string;
  rejectionReason?: string | null;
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
  const [editing, setEditing] = React.useState<ClinicWebPushTemplateItem | null>(
    null
  );
  const [title, setTitle] = React.useState("");
  const [body, setBody] = React.useState("");
  const [isSaving, setIsSaving] = React.useState(false);
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const platformTemplates = templates.filter((t) => t.isPlatformDefault);
  const customTemplates = templates.filter((t) => !t.isPlatformDefault);
  const hasActiveCustom = customTemplates.some((t) => t.isActive);

  function openCreate() {
    setEditing(null);
    setTitle("");
    setBody("");
    setModalOpen(true);
  }

  function openEdit(tpl: ClinicWebPushTemplateItem) {
    setEditing(tpl);
    setTitle(tpl.title);
    setBody(tpl.body);
    setModalOpen(true);
  }

  function insertVar(key: string) {
    setBody((prev) => `${prev}${prev && !prev.endsWith(" ") ? " " : ""}{${key}} `);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setIsSaving(true);
    try {
      const res = editing
        ? await updateClinicCustomWebPushMessageAction({
            templateId: editing.id,
            categoryKey,
            title,
            body,
          })
        : await createClinicCustomWebPushMessageAction({
            categoryKey,
            title,
            body,
          });

      if (!res.success) {
        toast.error(res.error || "خطا در ثبت پیام");
        return;
      }
      toast.success(
        editing
          ? "پیام ویرایش شد و برای بررسی مجدد ادمین ارسال گردید."
          : "پیام ارسال شد و تا زمان تایید ادمین غیرفعال است."
      );
      setModalOpen(false);
      setEditing(null);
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

      {customTemplates.map((tpl) => {
        const isRejected = tpl.approvalStatus === "Rejected";
        const isApproved = tpl.approvalStatus === "Approved";

        return (
          <Card
            key={tpl.id}
            className={
              isRejected
                ? "border-destructive/50 p-4 shadow-xs"
                : "border-border/60 p-4 shadow-xs"
            }
          >
            <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 p-0 pb-2">
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="text-sm font-bold">{tpl.title}</CardTitle>
                <Badge
                  variant={
                    isApproved
                      ? "default"
                      : isRejected
                      ? "destructive"
                      : "secondary"
                  }
                  className="text-[10px]"
                >
                  {isApproved
                    ? "تایید شده"
                    : isRejected
                    ? "رد شده"
                    : "در حال بررسی"}
                </Badge>
              </div>

              <div className="flex items-center gap-1.5">
                {isApproved && (
                  <Switch
                    checked={tpl.isActive}
                    disabled={busyId === tpl.id}
                    onCheckedChange={() => handleSetActive(tpl)}
                  />
                )}

                <Button
                  size="icon"
                  variant="ghost"
                  className="size-8"
                  disabled={busyId === tpl.id}
                  onClick={() => openEdit(tpl)}
                  title="ویرایش"
                >
                  <Pencil className="size-3.5" />
                </Button>

                <Button
                  size="icon"
                  variant="ghost"
                  className="size-8 text-destructive"
                  disabled={busyId === tpl.id}
                  onClick={() => handleDelete(tpl.id)}
                  title="حذف"
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            </CardHeader>

            <CardContent className="space-y-2.5 p-0">
              <p className="rounded-xl bg-muted/40 p-3 text-xs leading-relaxed">
                {renderWebPushTemplate(tpl.body, sampleVars)}
              </p>

              {isRejected && (
                <div className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
                  <AlertCircle className="mt-0.5 size-4 shrink-0" />
                  <div>
                    <p className="font-bold">علت رد شدن توسط ادمین:</p>
                    <p className="mt-0.5">
                      {tpl.rejectionReason || "علتی ثبت نشده است."}
                    </p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}

      <Button
        type="button"
        size="icon"
        onClick={openCreate}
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
              {editing
                ? `ویرایش پیام وب‌پوش (${categoryTitle})`
                : `افزودن پیام وب‌پوش (${categoryTitle})`}
            </ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              قالب پس از ثبت برای بررسی ادمین ارسال می‌شود و تا زمان تایید غیرفعال می‌ماند.
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>
          <form onSubmit={handleSave} className="contents">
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
                {isSaving
                  ? "در حال ارسال..."
                  : editing
                  ? "ثبت ویرایش و ارسال برای بررسی"
                  : "ارسال برای بررسی ادمین"}
              </Button>
            </ResponsiveDialogFooter>
          </form>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </div>
  );
}
