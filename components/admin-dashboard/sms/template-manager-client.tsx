// components/admin-dashboard/sms/TemplateManagerClient.tsx
"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Unlink } from "lucide-react";
import { toastManager } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import {
  deleteTemplateAction,
  saveAndSendTemplateToKavenegarAction,
  syncTemplatesFromKavenegarAction,
  type TemplateDeleteScope,
} from "@/app/admin-dashboard/(dashboard)/sms/templates/actions";
import { unassignTemplateFromCategoryAction } from "@/app/admin-dashboard/(dashboard)/sms/categories/actions";
import { TemplateFormCard, type TemplateFormValues } from "./template-form-card";
import { TemplateRemoteListCard } from "./template-remote-list-card";
import {
  DEFAULT_SMS_CATEGORIES,
  type AdminSmsTemplateItem,
  type SmsMessageCategoryItem,
} from "./types";

interface TemplateManagerClientProps {
  initialTemplates: AdminSmsTemplateItem[];
  clinicOptions: { id: string; name: string }[];
  categories?: SmsMessageCategoryItem[];
  lockedCategoryKey?: string;
  pageTitle?: string;
  pageDescription?: string;
}

function extractActionError(res: unknown, fallback: string): string {
  if (
    res &&
    typeof res === "object" &&
    "error" in res &&
    typeof (res as { error?: unknown }).error === "string" &&
    (res as { error: string }).error.trim()
  ) {
    return (res as { error: string }).error;
  }
  return fallback;
}

export function TemplateManagerClient({
  initialTemplates,
  clinicOptions,
  categories = DEFAULT_SMS_CATEGORIES,
  lockedCategoryKey,
  pageTitle = "مدیریت الگوهای اعتبارسنجی و پیام کاوه‌نگار",
  pageDescription = "ایجاد، ارسال و دریافت لیست الگوها از کاوه‌نگار به همراه وضعیت تایید (Approved / PendingReview / Rejected)",
}: TemplateManagerClientProps) {
  const router = useRouter();
  const [dismissedDefaultIds, setDismissedDefaultIds] = React.useState<
    string[]
  >([]);
  const [editingTemplate, setEditingTemplate] =
    React.useState<AdminSmsTemplateItem | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isSyncing, setIsSyncing] = React.useState(false);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const [unassigningId, setUnassigningId] = React.useState<string | null>(null);

  const visibleTemplates = React.useMemo(
    () =>
      initialTemplates.filter((tpl) => !dismissedDefaultIds.includes(tpl.id)),
    [initialTemplates, dismissedDefaultIds]
  );

  async function handleSubmit(
    values: TemplateFormValues,
    sendToKavenegar: boolean
  ) {
    setIsSubmitting(true);
    try {
      const res = await saveAndSendTemplateToKavenegarAction({
        ...values,
        eventCategory: lockedCategoryKey || values.eventCategory,
        sendToKavenegar,
      });

      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا در ثبت الگو",
          description: extractActionError(res, "عملیات انجام نشد."),
        });
        return;
      }

      toastManager.add({
        type: "success",
        title: sendToKavenegar
          ? "الگو به کاوه‌نگار ارسال شد"
          : "پیش‌نویس ذخیره شد",
        description: sendToKavenegar
          ? `الگوی ${res.templateName} برای بررسی و تایید در کاوه‌نگار ثبت شد.`
          : "الگو به‌صورت محلی ذخیره شد.",
      });

      setEditingTemplate(null);
      router.refresh();
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleSync() {
    setIsSyncing(true);
    try {
      const res = await syncTemplatesFromKavenegarAction();
      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا در دریافت از کاوه‌نگار",
          description: extractActionError(res, "لیست الگوها دریافت نشد."),
        });
        return;
      }

      toastManager.add({
        type: "success",
        title: "وضعیت الگوها به‌روز شد",
        description: `${(res.syncedCount || 0).toLocaleString("fa-IR")} الگو از کاوه‌نگار دریافت و همگام شد.`,
      });
      router.refresh();
    } finally {
      setIsSyncing(false);
    }
  }

  async function handleDelete(
    id: string,
    kavenegarTemplateId?: string | null,
    scope: TemplateDeleteScope = "KAVENEGAR"
  ) {
    setDeletingId(id);
    try {
      const res = await deleteTemplateAction(id, kavenegarTemplateId, scope);
      if (!res.success) {
        toastManager.add({
          type: "error",
          title:
            scope === "DB"
              ? "خطا در حذف از دیتابیس"
              : "خطا در حذف از کاوه‌نگار",
          description: extractActionError(res, "حذف انجام نشد."),
        });
        return;
      }

      if (id.startsWith("default-tpl-")) {
        setDismissedDefaultIds((prev) =>
          prev.includes(id) ? prev : [...prev, id]
        );
      }

      toastManager.add({
        type: "success",
        title:
          scope === "DB" ? "الگو از دیتابیس حذف شد" : "الگو حذف شد",
        description:
          scope === "DB"
            ? "رکورد الگو با موفقیت از دیتابیس سیستم حذف شد."
            : "الگو با موفقیت حذف شد.",
      });

      if (editingTemplate?.id === id) {
        setEditingTemplate(null);
      }
      router.refresh();
    } finally {
      setDeletingId(null);
    }
  }

  async function handleUnassign(tpl: AdminSmsTemplateItem) {
    if (!lockedCategoryKey) return;
    setUnassigningId(tpl.id);
    try {
      const res = await unassignTemplateFromCategoryAction({
        templateId: tpl.id,
        templateName: tpl.templateName,
        categoryKey: lockedCategoryKey,
      });

      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا در حذف الگو از دسته",
          description: extractActionError(res, "عملیات انجام نشد."),
        });
        return;
      }

      toastManager.add({
        type: "success",
        title: "الگو از دسته‌بندی جدا شد",
        description: `الگوی «${tpl.title}» از این دسته‌بندی حذف شد.`,
      });
      router.refresh();
    } finally {
      setUnassigningId(null);
    }
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto w-full" dir="rtl">
      <div>
        <h1 className="text-xl font-bold tracking-tight">{pageTitle}</h1>
        <p className="text-xs text-muted-foreground mt-1">{pageDescription}</p>
      </div>

      <TemplateFormCard
        initialTemplate={editingTemplate}
        clinicOptions={clinicOptions}
        categories={categories}
        lockedCategoryKey={lockedCategoryKey}
        onSubmitForm={handleSubmit}
        onReset={() => setEditingTemplate(null)}
        isSubmitting={isSubmitting}
      />

      {lockedCategoryKey && visibleTemplates.length > 0 && (
        <div className="rounded-xl border border-border/60 bg-muted/20 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-medium">
            حذف سریع اتصال الگوها از این دسته‌بندی:
          </span>
          <div className="flex flex-wrap gap-1.5">
            {visibleTemplates.map((tpl) => (
              <Button
                key={tpl.id}
                type="button"
                size="sm"
                variant="outline"
                disabled={unassigningId === tpl.id}
                onClick={() => handleUnassign(tpl)}
                className="h-7 text-xs gap-1 bg-background text-destructive hover:text-destructive"
              >
                <Unlink className="size-3" />
                <span>جدا کردن «{tpl.title}»</span>
              </Button>
            ))}
          </div>
        </div>
      )}

      <TemplateRemoteListCard
        templates={visibleTemplates}
        onSyncFromKavenegar={handleSync}
        onEditTemplate={(tpl) => setEditingTemplate(tpl)}
        onDeleteTemplate={handleDelete}
        isSyncing={isSyncing}
        deletingId={deletingId}
      />
    </div>
  );
}
