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
} from "lucide-react";
import type { PlanTier } from "@prisma/client";
import { toastManager } from "@/components/ui/toast";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { updateClinicSubscriptionAndSmsAction } from "@/app/admin-dashboard/(dashboard)/clinics/actions";
import type { ClinicProfileProps, ClinicSocials } from "./clinic-profile/types";
import { ClinicProfileHeader } from "./clinic-profile/ClinicProfileHeader";
import { ClinicInfoTab } from "./clinic-profile/ClinicInfoTab";
import { ClinicPlansTab } from "./clinic-profile/ClinicPlansTab";
import { ClinicSecondaryTabs } from "./clinic-profile/ClinicSecondaryTabs";

export type { ClinicProfileProps };

const TAB_TRIGGER_CLASS =
  "gap-2 text-xs rounded-lg px-4 data-[active]:bg-primary data-[active]:text-primary-foreground data-[active]:shadow-xs";

export function ClinicProfile({ initialData }: ClinicProfileProps) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();

  const [province, setProvince] = React.useState(initialData?.province || "تهران");
  const [city, setCity] = React.useState(initialData?.city || "تهران");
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

  const [currentPlan, setCurrentPlan] = React.useState<PlanTier>(
    initialData?.currentPlan || "FREE"
  );
  const [addDays, setAddDays] = React.useState("30");
  const [addSmsCount, setAddSmsCount] = React.useState("0");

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

  function handleSaveAll() {
    if (!initialData?.id) return;
    startTransition(async () => {
      const res = await updateClinicSubscriptionAndSmsAction({
        clinicId: initialData.id,
        name: clinicName,
        managerName,
        registerPhone,
        landlinePhone: officePhone,
        secondaryPhone,
        postalCode,
        medicalCouncilCode,
        province,
        city,
        address,
        website,
        instagram: socials.instagram.handle,
        socials,
        currentPlan,
        addDays: Number(addDays) || 0,
        addSmsCount: Number(addSmsCount) || 0,
      });

      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا در ذخیره تغییرات",
          description: res.error || "ذخیره اطلاعات کلینیک انجام نشد.",
        });
        return;
      }

      toastManager.add({
        type: "success",
        title: "تغییرات ذخیره شد",
        description: "اطلاعات کلینیک، اشتراک و شارژ پیامکی به‌روزرسانی شد.",
      });
      setAddSmsCount("0");
      router.refresh();
    });
  }

  const tickets = initialData?.tickets ?? [];
  const smsLogs = initialData?.smsLogs ?? [];
  const subscriptions = initialData?.subscriptions ?? [];

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto w-full" dir="rtl">
      <ClinicProfileHeader
        clinicName={clinicName}
        managerName={managerName}
        registerPhone={registerPhone}
        province={province}
        city={city}
        smsBalance={initialData?.smsBalance ?? 0}
        isPending={isPending}
        onSave={handleSaveAll}
      />

      <Tabs defaultValue="info" dir="rtl" className="w-full">
        <div className="flex justify-center w-full mb-6">
          <TabsList className="p-1 bg-muted/70 border border-border/60 rounded-xl max-w-full overflow-x-auto justify-start sm:justify-center gap-1 [&_[data-slot=tabs-indicator]]:hidden">
            <TabsTrigger value="info" className={TAB_TRIGGER_CLASS}>
              <Building2 className="h-4 w-4" />
              اطلاعات کلینیک
            </TabsTrigger>
            <TabsTrigger value="plans" className={TAB_TRIGGER_CLASS}>
              <Layers className="h-4 w-4" />
              پلن‌ها و شارژ پیامک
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
          />
        </TabsContent>

        <TabsContent value="plans">
          <ClinicPlansTab
            currentPlan={currentPlan}
            setCurrentPlan={setCurrentPlan}
            daysRemaining={initialData?.daysRemaining ?? 0}
            smsBalance={initialData?.smsBalance ?? 0}
            addDays={addDays}
            setAddDays={setAddDays}
            addSmsCount={addSmsCount}
            setAddSmsCount={setAddSmsCount}
            onSave={handleSaveAll}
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
