// components/admin-dashboard/sms/SmsAdminDashboard.tsx
"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { MessageSquare, Layers, Wallet, Webhook } from "lucide-react";
import { toastManager } from "@/components/ui/toast";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  upsertAdminSmsTemplateAction,
  deleteAdminSmsTemplateAction,
  saveAdminSmsSettingsAction,
  createSmsPackageAction,
  upsertSmsWebhookAction,
  deleteSmsWebhookAction,
} from "@/app/admin-dashboard/(dashboard)/sms/actions";
import { SmsBalanceOverview } from "./sms-balance-overview";
import { SmsTemplateEditor } from "./sms-template-editor";
import { SmsTemplatesList } from "./sms-templates-list";
import { SmsPricingAndPackages } from "./sms-pricing-and-packages";
import { SmsFallbackAndWebhooks } from "./sms-fallback-and-webhooks";
import type {
  AdminSmsFinancialStats,
  AdminSmsSettingsData,
  AdminSmsTemplateItem,
  KavenegarAccountSummary,
  SmsPackageItem,
  SmsWebhookItem,
} from "./types";

interface SmsAdminDashboardProps {
  account: KavenegarAccountSummary;
  initialTemplates: AdminSmsTemplateItem[];
  initialPackages: SmsPackageItem[];
  initialWebhooks: SmsWebhookItem[];
  initialSettings: AdminSmsSettingsData;
  financials: AdminSmsFinancialStats;
}

const TAB_TRIGGER_CLASS =
  "gap-2 text-xs rounded-lg px-4 data-[active]:bg-primary data-[active]:text-primary-foreground data-[active]:shadow-xs";

export function SmsAdminDashboard({
  account,
  initialTemplates,
  initialPackages,
  initialWebhooks,
  initialSettings,
  financials,
}: SmsAdminDashboardProps) {
  const router = useRouter();
  const [isSaving, setIsSaving] = React.useState(false);
  const [deletingTemplateId, setDeletingTemplateId] = React.useState<string | null>(
    null
  );
  const [editingTemplate, setEditingTemplate] =
    React.useState<AdminSmsTemplateItem | null>(null);

  async function handleSaveTemplate(payload: Omit<AdminSmsTemplateItem, "id">) {
    setIsSaving(true);
    try {
      const res = await upsertAdminSmsTemplateAction({
        id: editingTemplate?.id && !editingTemplate.id.startsWith("default-tpl-")
          ? editingTemplate.id
          : undefined,
        ...payload,
      });
      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا در ذخیره الگو",
          description: res.error || "ذخیره الگو انجام نشد.",
        });
        return;
      }
      toastManager.add({
        type: "success",
        title: "الگو ذخیره شد",
        description: "الگوی پیام و نگاشت توکن‌ها در سیستم ثبت شد.",
      });
      setEditingTemplate(null);
      router.refresh();
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDeleteTemplate(id: string) {
    setDeletingTemplateId(id);
    try {
      const res = await deleteAdminSmsTemplateAction(id);
      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا در حذف الگو",
          description: res.error || "حذف الگو انجام نشد.",
        });
        return;
      }
      toastManager.add({
        type: "success",
        title: "الگو حذف شد",
      });
      if (editingTemplate?.id === id) {
        setEditingTemplate(null);
      }
      router.refresh();
    } finally {
      setDeletingTemplateId(null);
    }
  }

  async function handleSavePricing(next: {
    clinicSmsUnitPriceRial: number;
    clinicVoicePriceRial: number;
  }) {
    setIsSaving(true);
    try {
      const res = await saveAdminSmsSettingsAction({
        ...initialSettings,
        ...next,
      });
      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا در ذخیره تعرفه‌ها",
          description: res.error,
        });
        return;
      }
      toastManager.add({
        type: "success",
        title: "تعرفه‌های کلینیک ذخیره شد",
      });
      router.refresh();
    } finally {
      setIsSaving(false);
    }
  }

  async function handleCreatePackage(pkg: {
    title: string;
    description: string;
    smsCount: number;
    voiceCallCount: number;
    priceRial: number;
  }) {
    setIsSaving(true);
    try {
      const res = await createSmsPackageAction(pkg);
      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا در ساخت پکیج",
          description: res.error,
        });
        return;
      }
      toastManager.add({
        type: "success",
        title: "پکیج پیامکی ایجاد شد",
      });
      router.refresh();
    } finally {
      setIsSaving(false);
    }
  }

  async function handleSaveFallbackAndSecret(next: {
    defaultSourceType: 0 | 1;
    defaultFallBackMethod: 0 | 1 | 2 | 3;
    webhookSecret: string;
  }) {
    setIsSaving(true);
    try {
      const res = await saveAdminSmsSettingsAction({
        ...initialSettings,
        ...next,
      });
      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا در ذخیره تنظیمات فال‌بک",
          description: res.error,
        });
        return;
      }
      toastManager.add({
        type: "success",
        title: "تنظیمات فال‌بک ذخیره شد",
      });
      router.refresh();
    } finally {
      setIsSaving(false);
    }
  }

  async function handleUpsertWebhook(wh: {
    id?: string;
    title: string;
    eventType: string;
    url: string;
    isActive: boolean;
    notes: string;
  }) {
    setIsSaving(true);
    try {
      const res = await upsertSmsWebhookAction(wh);
      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا در ذخیره وب‌هوک",
          description: res.error,
        });
        return;
      }
      toastManager.add({
        type: "success",
        title: "وب‌هوک ذخیره شد",
      });
      router.refresh();
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDeleteWebhook(id: string) {
    setIsSaving(true);
    try {
      const res = await deleteSmsWebhookAction(id);
      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا در حذف وب‌هوک",
          description: res.error,
        });
        return;
      }
      toastManager.add({
        type: "success",
        title: "وب‌هوک حذف شد",
      });
      router.refresh();
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto w-full" dir="rtl">
      <div>
        <h1 className="text-xl font-bold tracking-tight">
          مدیریت سامانه پیامکی و تماس صوتی (کاوه‌نگار)
        </h1>
        <p className="text-xs text-muted-foreground mt-1">
          مدیریت الگوهای آماده، نگاشت توکن‌ها، تنظیمات فال‌بک، تعرفه و پکیج کلینیک‌ها، سود/زیان و وب‌هوک‌ها
        </p>
      </div>

      <SmsBalanceOverview account={account} />

      <Tabs defaultValue="templates" dir="rtl" className="w-full">
        <div className="flex justify-center w-full mb-5">
          <TabsList className="p-1 bg-muted/70 border border-border/60 rounded-xl max-w-full overflow-x-auto justify-start sm:justify-center gap-1 [&_[data-slot=tabs-indicator]]:hidden">
            <TabsTrigger value="templates" className={TAB_TRIGGER_CLASS}>
              <Layers className="size-4" />
              الگوهای آماده و نگاشت
            </TabsTrigger>
            <TabsTrigger value="pricing" className={TAB_TRIGGER_CLASS}>
              <Wallet className="size-4" />
              تعرفه، پکیج و سود/زیان
            </TabsTrigger>
            <TabsTrigger value="fallback-webhooks" className={TAB_TRIGGER_CLASS}>
              <Webhook className="size-4" />
              فال‌بک و وب‌هوک‌ها
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="templates" className="space-y-6">
          <SmsTemplateEditor
            initialTemplate={editingTemplate}
            onSave={handleSaveTemplate}
            onCancelEdit={() => setEditingTemplate(null)}
            isSaving={isSaving}
          />
          <SmsTemplatesList
            templates={initialTemplates}
            onEdit={(tpl) => setEditingTemplate(tpl)}
            onDelete={handleDeleteTemplate}
            isDeletingId={deletingTemplateId}
          />
        </TabsContent>

        <TabsContent value="pricing">
          <SmsPricingAndPackages
            settings={initialSettings}
            packages={initialPackages}
            financials={financials}
            onSavePricing={handleSavePricing}
            onCreatePackage={handleCreatePackage}
            isSaving={isSaving}
          />
        </TabsContent>

        <TabsContent value="fallback-webhooks">
          <SmsFallbackAndWebhooks
            settings={initialSettings}
            webhooks={initialWebhooks}
            onSaveFallbackAndSecret={handleSaveFallbackAndSecret}
            onUpsertWebhook={handleUpsertWebhook}
            onDeleteWebhook={handleDeleteWebhook}
            isSaving={isSaving}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
