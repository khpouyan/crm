// components/admin-dashboard/ClinicProfile.tsx
"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  Phone,
  MessageSquare,
  CreditCard,
  Tag,
  Layers,
  Puzzle,
  Wallet,
} from "lucide-react";
import { toastManager } from "@/components/ui/toast";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  saveClinicInfoAction,
  saveClinicPlanAction,
  saveClinicModulesAction,
} from "@/app/admin-dashboard/(dashboard)/clinics/actions";
import {
  DEFAULT_CLINIC_MODULES,
  type ClinicProfileProps,
  type ClinicSocials,
  type ClinicModulesState,
} from "./clinic-profile/types";
import { ClinicProfileHeader } from "./clinic-profile/clinic-profile-header";
import { ClinicInfoTab } from "./clinic-profile/clinic-info-tab";
import { ClinicWalletTab } from "./clinic-profile/clinic-wallet-tab";
import { ClinicPlansTab } from "./clinic-profile/clinic-plans-tab";
import { ClinicModulesTab } from "./clinic-profile/clinic-modules-tab";
import { ClinicSecondaryTabs } from "./clinic-profile/clinic-secondary-tabs";

export type { ClinicProfileProps };

const TAB_TRIGGER_CLASS =
  "gap-2 text-xs rounded-lg px-4 data-[active]:bg-primary data-[active]:text-primary-foreground data-[active]:shadow-xs";

export function ClinicProfile({ initialData }: ClinicProfileProps) {
  const router = useRouter();
  const [savingSection, setSavingSection] = React.useState<
    "info" | "plans" | "modules" | null
  >(null);

  const [province, setProvince] = React.useState(initialData?.province || "");
  const [city, setCity] = React.useState(initialData?.city || "");
  const [clinicName, setClinicName] = React.useState(
    initialData?.name || `کلینیک تخصصی (${initialData?.id || "ثبت‌شده"})`
  );
  const [managerName, setManagerName] = React.useState(
    initialData?.managerName || "مدیر مرکز"
  );
  const [registerPhone, setRegisterPhone] = React.useState(
    initialData?.registerPhone || ""
  );
  const [officePhone, setOfficePhone] = React.useState(
    initialData?.officePhone || ""
  );
  const [secondaryPhone, setSecondaryPhone] = React.useState(
    initialData?.secondaryPhone || ""
  );
  const [postalCode, setPostalCode] = React.useState(
    initialData?.postalCode || ""
  );
  const [medicalCouncilCode, setMedicalCouncilCode] = React.useState(
    initialData?.medicalCouncilCode || ""
  );
  const [address, setAddress] = React.useState(initialData?.address || "");
  const [website, setWebsite] = React.useState(initialData?.website || "");

  React.useEffect(() => {
    setProvince(initialData?.province || "");
    setCity(initialData?.city || "");
  }, [initialData?.id, initialData?.province, initialData?.city]);

  const [selectedPlanId, setSelectedPlanId] = React.useState<string | null>(
    initialData?.activePlanId ?? null
  );
  const [startDate, setStartDate] = React.useState<Date | null>(() =>
    initialData?.planStartedAt ? new Date(initialData.planStartedAt) : null
  );
  const [endDate, setEndDate] = React.useState<Date | null>(() =>
    initialData?.planExpiresAt ? new Date(initialData.planExpiresAt) : null
  );
  const [maxStaffInput, setMaxStaffInput] = React.useState<string>(
    typeof initialData?.maxStaffOverride === "number"
      ? String(initialData.maxStaffOverride)
      : ""
  );

  React.useEffect(() => {
    setSelectedPlanId(initialData?.activePlanId ?? null);
    setStartDate(
      initialData?.planStartedAt ? new Date(initialData.planStartedAt) : null
    );
    setEndDate(
      initialData?.planExpiresAt ? new Date(initialData.planExpiresAt) : null
    );
    setMaxStaffInput(
      typeof initialData?.maxStaffOverride === "number"
        ? String(initialData.maxStaffOverride)
        : ""
    );
  }, [
    initialData?.id,
    initialData?.activePlanId,
    initialData?.planStartedAt,
    initialData?.planExpiresAt,
    initialData?.maxStaffOverride,
  ]);

  const [modules, setModules] = React.useState<ClinicModulesState>({
    ...DEFAULT_CLINIC_MODULES,
    ...(initialData?.modules || {}),
  });

  const [socials, setSocials] = React.useState<ClinicSocials>({
    instagram: {
      handle: initialData?.socials?.instagram?.handle || "",
      phone: initialData?.socials?.instagram?.phone || "",
    },
    telegram: {
      channel: initialData?.socials?.telegram?.channel || "",
      phone: initialData?.socials?.telegram?.phone || "",
    },
    bale: {
      channel: initialData?.socials?.bale?.channel || "",
      phone: initialData?.socials?.bale?.phone || "",
    },
    rubika: {
      channel: initialData?.socials?.rubika?.channel || "",
      phone: initialData?.socials?.rubika?.phone || "",
    },
    eitaa: {
      channel: initialData?.socials?.eitaa?.channel || "",
      phone: initialData?.socials?.eitaa?.phone || "",
    },
  });

  async function handleSaveInfo() {
    if (!initialData?.id || savingSection) return;
    setSavingSection("info");
    try {
      const res = await saveClinicInfoAction({
        clinicId: initialData.id,
        name: clinicName,
        managerName,
        landlinePhone: officePhone,
        secondaryPhone,
        postalCode,
        medicalCouncilCode,
        province: province || null,
        city: city || null,
        address,
        website,
        socials,
      });

      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا در ذخیره اطلاعات",
          description: res.error || "ذخیره اطلاعات کلینیک انجام نشد.",
        });
        return;
      }

      toastManager.add({
        type: "success",
        title: "اطلاعات کلینیک ذخیره شد",
        description: "فقط تغییرات مربوط به اطلاعات کلینیک ثبت شد.",
      });
      router.refresh();
    } finally {
      setSavingSection(null);
    }
  }

  async function handleSavePlans() {
    if (!initialData?.id || savingSection) return;
    setSavingSection("plans");
    try {
      const parsedStaffOverride =
        maxStaffInput.trim() === ""
          ? null
          : Math.max(0, Number(maxStaffInput) || 0);

      const res = await saveClinicPlanAction({
        clinicId: initialData.id,
        activePlanId: selectedPlanId,
        planExpiresAt: endDate ? endDate.toISOString() : null,
        maxStaffOverride: parsedStaffOverride,
        syncPlanModules: Boolean(selectedPlanId),
      });

      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا در ذخیره پلن",
          description: res.error || "ذخیره تغییرات پلن انجام نشد.",
        });
        return;
      }

      toastManager.add({
        type: "success",
        title: "تغییرات پلن ذخیره شد",
        description: "پلن فعال، بازه تاریخ انقضا و سقف کاربران فعال ثبت شد.",
      });
      router.refresh();
    } finally {
      setSavingSection(null);
    }
  }

  async function handleSaveModules() {
    if (!initialData?.id || savingSection) return;
    setSavingSection("modules");
    try {
      const res = await saveClinicModulesAction({
        clinicId: initialData.id,
        modules,
      });

      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا در ذخیره ماژول‌ها",
          description: res.error || "ذخیره وضعیت ماژول‌ها انجام نشد.",
        });
        return;
      }

      toastManager.add({
        type: "success",
        title: "وضعیت ماژول‌ها ذخیره شد",
        description: "فقط تغییرات ماژول‌های مرکز ذخیره شد.",
      });
      router.refresh();
    } finally {
      setSavingSection(null);
    }
  }

  const tickets = initialData?.tickets ?? [];
  const smsLogs = initialData?.smsLogs ?? [];
  const subscriptions = initialData?.subscriptions ?? [];
  const walletTransactions = initialData?.walletTransactions ?? [];

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto w-full" dir="rtl">
      <ClinicProfileHeader
        clinicName={clinicName}
        managerName={managerName}
        registerPhone={registerPhone}
        province={province}
        city={city}
        smsBalance={initialData?.smsBalance ?? 0}
        walletBalance={initialData?.walletBalance ?? 0}
        isPending={savingSection !== null}
        onSave={handleSaveInfo}
      />

      <Tabs defaultValue="info" dir="rtl" className="w-full">
        <div className="flex justify-center w-full mb-6">
          <TabsList className="p-1 bg-muted/70 border border-border/60 rounded-xl max-w-full overflow-x-auto justify-start sm:justify-center gap-1 [&_[data-slot=tabs-indicator]]:hidden">
            <TabsTrigger value="info" className={TAB_TRIGGER_CLASS}>
              <Building2 className="h-4 w-4" />
              اطلاعات کلینیک
            </TabsTrigger>
            <TabsTrigger value="wallet" className={TAB_TRIGGER_CLASS}>
              <Wallet className="h-4 w-4" />
              کیف پول واحد
            </TabsTrigger>
            <TabsTrigger value="plans" className={TAB_TRIGGER_CLASS}>
              <Layers className="h-4 w-4" />
              پلن‌ها
            </TabsTrigger>
            <TabsTrigger value="modules" className={TAB_TRIGGER_CLASS}>
              <Puzzle className="h-4 w-4" />
              ماژول‌ها
            </TabsTrigger>
            <TabsTrigger value="tickets" className={TAB_TRIGGER_CLASS}>
              <MessageSquare className="h-4 w-4" />
              تیکت‌ها ({tickets.length.toLocaleString("fa-IR")})
            </TabsTrigger>
            <TabsTrigger value="logs" className={TAB_TRIGGER_CLASS}>
              <Phone className="h-4 w-4" />
              مکالمات و پیامک‌ها ({smsLogs.length.toLocaleString("fa-IR")})
            </TabsTrigger>
            <TabsTrigger value="payments" className={TAB_TRIGGER_CLASS}>
              <CreditCard className="h-4 w-4" />
              تاریخچه پرداخت
            </TabsTrigger>
            <TabsTrigger value="discounts" className={TAB_TRIGGER_CLASS}>
              <Tag className="h-4 w-4" />
              کدهای تخفیف
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="info">
          <ClinicInfoTab
            clinicId={initialData?.id}
            clinicName={clinicName}
            setClinicName={setClinicName}
            managerName={managerName}
            setManagerName={setManagerName}
            registerPhone={registerPhone}
            setRegisterPhone={setRegisterPhone}
            officePhone={officePhone}
            setOfficePhone={setOfficePhone}
            secondaryPhone={secondaryPhone}
            setSecondaryPhone={setSecondaryPhone}
            medicalCouncilCode={medicalCouncilCode}
            setMedicalCouncilCode={setMedicalCouncilCode}
            province={province}
            setProvince={setProvince}
            city={city}
            setCity={setCity}
            postalCode={postalCode}
            setPostalCode={setPostalCode}
            address={address}
            setAddress={setAddress}
            website={website}
            setWebsite={setWebsite}
            socials={socials}
            setSocials={setSocials}
            isSaving={savingSection === "info"}
            onSaveInfo={handleSaveInfo}
          />
        </TabsContent>

        <TabsContent value="wallet">
          {initialData?.id && (
            <ClinicWalletTab
              clinicId={initialData.id}
              clinicName={clinicName}
              walletBalance={initialData.walletBalance ?? 0}
              summary={initialData.walletSummary}
              transactions={walletTransactions}
            />
          )}
        </TabsContent>

        <TabsContent value="plans">
          <ClinicPlansTab
            selectedPlanId={selectedPlanId}
            setSelectedPlanId={setSelectedPlanId}
            availablePlans={initialData?.availablePlans ?? []}
            startDate={startDate}
            setStartDate={setStartDate}
            endDate={endDate}
            setEndDate={setEndDate}
            maxStaffInput={maxStaffInput}
            setMaxStaffInput={setMaxStaffInput}
            activeStaffCount={initialData?.activeStaffCount ?? 0}
            effectiveMaxStaff={initialData?.effectiveMaxStaff ?? 5}
            isSaving={savingSection === "plans"}
            onSavePlan={handleSavePlans}
          />
        </TabsContent>

        <TabsContent value="modules">
          <ClinicModulesTab
            modules={modules}
            setModules={setModules}
            smsBalance={initialData?.smsBalance ?? 0}
            isSaving={savingSection === "modules"}
            onSaveModules={handleSaveModules}
          />
        </TabsContent>

        <ClinicSecondaryTabs
          tickets={tickets}
          smsLogs={smsLogs}
          subscriptions={subscriptions}
        />
      </Tabs>
    </div>
  );
}
