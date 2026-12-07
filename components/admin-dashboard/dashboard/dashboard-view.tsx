import React from "react";
import { StatsCards } from "./stats-cards";
import { ServerStatusCard } from "./server-status-card";
import { SmsPanelCard } from "./sms-panel-card";
import { CloudStorageCard } from "./cloud-storage-card";
import { ClinicsDistributionCard } from "./clinics-distribution-card";
import { TicketsStatusCard } from "./tickets-status-card";

export default function DashboardView() {
  return (
    <div className="flex flex-col gap-6 p-4 md:p-6" dir="rtl">
      {/* ردیف اول: ۴ کارت آماری بالا */}
      <StatsCards />

      {/* ردیف دوم بخش الف: وضعیت سرورها */}
      <ServerStatusCard />

      {/* ردیف دوم بخش ب: دو باکس در کنار هم (پنل پیامک و فضای ذخیره‌ساز) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <SmsPanelCard />
        <CloudStorageCard />
      </div>

      {/* ردیف سوم: جدول پراکندگی کلینیک‌ها و وضعیت تیکت‌ها در کنار هم */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ClinicsDistributionCard />
        <TicketsStatusCard />
      </div>
    </div>
  );
}
