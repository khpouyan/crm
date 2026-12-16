"use client";

import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CalendarClock,
  Image as ImageIcon,
  MapPin,
  Phone,
  Stethoscope,
  Wallet,
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { toPersianDigits } from "@/lib/localization/persian-date";
import {
  ClinicServicesTab,
  type ClinicServiceRecordItem,
} from "./clinic-services-tab";
import { ClinicWalletTab, type ClinicWalletTxItem } from "./clinic-wallet-tab";
import {
  ClinicAttachmentsTab,
  type ClinicAttachmentItem,
} from "./clinic-attachments-tab";

interface ClinicDetailClientProps {
  clinic: {
    id: string;
    name: string;
    province: string | null;
    city: string | null;
    address: string | null;
    landlinePhone: string | null;
  };
  walletBalance: number;
  allowAttachmentsView: boolean;
  initialTab: string;
  services: ClinicServiceRecordItem[];
  walletTransactions: ClinicWalletTxItem[];
  attachments: ClinicAttachmentItem[];
}

export function ClinicDetailClient({
  clinic,
  walletBalance,
  allowAttachmentsView,
  initialTab,
  services,
  walletTransactions,
  attachments,
}: ClinicDetailClientProps) {
  const validTabs = [
    "services",
    "wallet",
    "appointments",
    ...(allowAttachmentsView ? ["attachments"] : []),
  ];
  const defaultTab = validTabs.includes(initialTab) ? initialTab : "services";

  const locationText = [clinic.province, clinic.city].filter(Boolean).join("، ");

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/dashboard/clinics"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowRight className="size-4" />
          بازگشت به لیست کلینیک‌ها
        </Link>
      </div>

      <Card className="border-border/80 shadow-none">
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex items-start gap-3">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Building2 className="size-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold sm:text-xl">{clinic.name}</h1>
              <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                {locationText && (
                  <span className="flex items-center gap-1">
                    <MapPin className="size-3.5" />
                    {locationText}
                  </span>
                )}
                {clinic.landlinePhone && (
                  <span className="flex items-center gap-1 font-mono" dir="ltr">
                    <Phone className="size-3.5" />
                    {toPersianDigits(clinic.landlinePhone)}
                  </span>
                )}
              </div>
              {clinic.address && (
                <p className="mt-1 text-xs text-muted-foreground">{clinic.address}</p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue={defaultTab} dir="rtl" className="space-y-4">
        <TabsList className="h-auto w-full flex-wrap justify-start gap-1 bg-muted/60 p-1 [&_[data-slot=tabs-indicator]]:hidden">
          <TabsTrigger
            value="services"
            className="gap-1.5 data-[active]:bg-primary data-[active]:text-primary-foreground data-[active]:shadow-xs"
          >
            <Stethoscope className="size-4" />
            خدمات و هزینه‌ها
          </TabsTrigger>

          <TabsTrigger
            value="wallet"
            className="gap-1.5 data-[active]:bg-primary data-[active]:text-primary-foreground data-[active]:shadow-xs"
          >
            <Wallet className="size-4" />
            کیف پول
          </TabsTrigger>

          {allowAttachmentsView && (
            <TabsTrigger
              value="attachments"
              className="gap-1.5 data-[active]:bg-primary data-[active]:text-primary-foreground data-[active]:shadow-xs"
            >
              <ImageIcon className="size-4" />
              مدارک و تصاویر
            </TabsTrigger>
          )}

          <TabsTrigger
            value="appointments"
            className="gap-1.5 data-[active]:bg-primary data-[active]:text-primary-foreground data-[active]:shadow-xs"
          >
            <CalendarClock className="size-4" />
            نوبت‌ها
          </TabsTrigger>
        </TabsList>

        <TabsContent value="services">
          <ClinicServicesTab services={services} />
        </TabsContent>

        <TabsContent value="wallet">
          <ClinicWalletTab
            clinicId={clinic.id}
            clinicName={clinic.name}
            balance={walletBalance}
            transactions={walletTransactions}
          />
        </TabsContent>

        {allowAttachmentsView && (
          <TabsContent value="attachments">
            <ClinicAttachmentsTab attachments={attachments} />
          </TabsContent>
        )}

        <TabsContent value="appointments">
          <Card className="border-dashed border-border shadow-none">
            <CardContent className="flex flex-col items-center justify-center gap-2 py-12 text-center">
              <CalendarClock className="size-8 text-muted-foreground/60" />
              <p className="text-sm font-medium text-muted-foreground">
                بخش رزرو آنلاین، مشاهده نوبت‌ها و درخواست جابه‌جایی در فاز ۵ فعال می‌شود.
              </p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
