// components/admin-dashboard/sms/TemplateManagerClient.tsx
"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toastManager } from "@/components/ui/toast";
import {
  deleteTemplateAction,
  saveAndSendTemplateToKavenegarAction,
  syncTemplatesFromKavenegarAction,
} from "@/app/admin-dashboard/(dashboard)/sms/templates/actions";
import { TemplateFormCard, type TemplateFormValues } from "./TemplateFormCard";
import { TemplateRemoteListCard } from "./TemplateRemoteListCard";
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
          description: res.error || "عملیات انجام نشد.",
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
          description: res.error || "لیست الگوها دریافت نشد.",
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

  async function handleDelete(id: string, kavenegarTemplateId?: string | null) {
    setDeletingId(id);
    try {
      const res = await deleteTemplateAction(id, kavenegarTemplateId);
      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا در حذف الگو",
          description: res.error || "حذف انجام نشد.",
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
        title: "الگو حذف شد",
        description: "الگو با موفقیت از سیستم حذف شد.",
      });

      if (editingTemplate?.id === id) {
        setEditingTemplate(null);
      }
      router.refresh();
    } finally {
      setDeletingId(null);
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
