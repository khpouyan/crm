"use client";

import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CalendarClock,
  Gift,
  Image as ImageIcon,
  MapPin,
  Phone,
  PhoneCall,
  Stethoscope,
  Wallet,
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
import {
  ClinicAppointmentsTab,
  type ClinicAppointmentItem,
} from "./clinic-appointments-tab";
import {
  ClinicCallCenterTab,
  type ClinicCallLogItem,
} from "./clinic-call-center-tab";
import {
  ClinicOffersTab,
  type ClinicOfferCashbackItem,
  type ClinicOfferDiscountItem,
} from "./clinic-offers-tab";
import type {
  BookableServiceOption,
  BookableTherapistOption,
} from "./book-appointment-dialog";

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
  allowRescheduleRequest: boolean;
  allowClientConfirm: boolean;
  allowClientCancelRequest: boolean;
  showOffersAndDiscounts: boolean;
  showCallCenterTab: boolean;
  initialTab: string;
  services: ClinicServiceRecordItem[];
  walletTransactions: ClinicWalletTxItem[];
  attachments: ClinicAttachmentItem[];
  appointments: ClinicAppointmentItem[];
  bookableServices: BookableServiceOption[];
  bookableTherapists: BookableTherapistOption[];
  callCenterLogs: ClinicCallLogItem[];
  offerDiscounts: ClinicOfferDiscountItem[];
  offerCashbacks: ClinicOfferCashbackItem[];
}

export function ClinicDetailClient({
  clinic,
  walletBalance,
  allowAttachmentsView,
  allowRescheduleRequest,
  allowClientConfirm,
  allowClientCancelRequest,
  showOffersAndDiscounts,
  showCallCenterTab,
  initialTab,
  services,
  walletTransactions,
  attachments,
  appointments,
  bookableServices,
  bookableTherapists,
  callCenterLogs,
  offerDiscounts,
  offerCashbacks,
}: ClinicDetailClientProps) {
  const validTabs = [
    "services",
    "appointments",
    "wallet",
    ...(showOffersAndDiscounts ? ["offers"] : []),
    ...(allowAttachmentsView ? ["attachments"] : []),
    ...(showCallCenterTab ? ["call-center"] : []),
  ];
  const defaultTab = validTabs.includes(initialTab) ? initialTab : "services";

  const locationText = [clinic.province, clinic.city].filter(Boolean).join("، ");
  const totalOffersCount = offerDiscounts.length + offerCashbacks.length;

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
            value="appointments"
            className="gap-1.5 data-[active]:bg-primary data-[active]:text-primary-foreground data-[active]:shadow-xs"
          >
            <CalendarClock className="size-4" />
            نوبت‌ها
          </TabsTrigger>

          <TabsTrigger
            value="wallet"
            className="gap-1.5 data-[active]:bg-primary data-[active]:text-primary-foreground data-[active]:shadow-xs"
          >
            <Wallet className="size-4" />
            کیف پول
          </TabsTrigger>

          {showOffersAndDiscounts && (
            <TabsTrigger
              value="offers"
              className="gap-1.5 data-[active]:bg-primary data-[active]:text-primary-foreground data-[active]:shadow-xs"
            >
              <Gift className="size-4" />
              تخفیف‌ها و آفرها
              {totalOffersCount > 0 && (
                <Badge
                  variant="secondary"
                  className="h-4 min-w-4 px-1 text-[10px] font-bold"
                >
                  {toPersianDigits(String(totalOffersCount))}
                </Badge>
              )}
            </TabsTrigger>
          )}

          {allowAttachmentsView && (
            <TabsTrigger
              value="attachments"
              className="gap-1.5 data-[active]:bg-primary data-[active]:text-primary-foreground data-[active]:shadow-xs"
            >
              <ImageIcon className="size-4" />
              مدارک و تصاویر
            </TabsTrigger>
          )}

          {showCallCenterTab && (
            <TabsTrigger
              value="call-center"
              className="gap-1.5 data-[active]:bg-primary data-[active]:text-primary-foreground data-[active]:shadow-xs"
            >
              <PhoneCall className="size-4" />
              گزارش کال‌سنتر
            </TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="services">
          <ClinicServicesTab services={services} />
        </TabsContent>

        <TabsContent value="appointments">
          <ClinicAppointmentsTab
            clinicId={clinic.id}
            clinicName={clinic.name}
            appointments={appointments}
            bookableServices={bookableServices}
            bookableTherapists={bookableTherapists}
            allowRescheduleRequest={allowRescheduleRequest}
            allowClientConfirm={allowClientConfirm}
            allowClientCancelRequest={allowClientCancelRequest}
          />
        </TabsContent>

        <TabsContent value="wallet">
          <ClinicWalletTab
            clinicId={clinic.id}
            clinicName={clinic.name}
            balance={walletBalance}
            transactions={walletTransactions}
          />
        </TabsContent>

        {showOffersAndDiscounts && (
          <TabsContent value="offers">
            <ClinicOffersTab
              clinicName={clinic.name}
              discounts={offerDiscounts}
              cashbacks={offerCashbacks}
            />
          </TabsContent>
        )}

        {allowAttachmentsView && (
          <TabsContent value="attachments">
            <ClinicAttachmentsTab attachments={attachments} />
          </TabsContent>
        )}

        {showCallCenterTab && (
          <TabsContent value="call-center">
            <ClinicCallCenterTab logs={callCenterLogs} />
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
