// components/admin-dashboard/ClinicProfile.tsx
"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  User,
  Phone,
  MapPin,
  Share2,
  HardDrive,
  MessageSquare,
  Mic,
  Bot,
  Database,
  Calculator,
  Headphones,
  BellRing,
  CreditCard,
  Tag,
  Sliders,
  Sparkles,
  ExternalLink,
  Layers,
  FileSpreadsheet,
  Save,
} from "lucide-react";
import type { PlanTier } from "@prisma/client";
import { toastManager } from "@/components/ui/toast";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Progress } from "@/components/ui/progress";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { formatJalali } from "@/lib/jalali";
import { updateClinicSubscriptionAndSmsAction } from "@/app/admin-dashboard/(dashboard)/clinics/actions";

export interface ClinicTicketSummary {
  id: string;
  subject: string;
  department: string;
  status: string;
  priority: string;
  updatedAt: string;
}

export interface ClinicSmsSummary {
  id: string;
  title: string;
  mobileNumber: string;
  partsCount: number;
  status: string;
  sentAt: string;
}

export interface ClinicSubscriptionSummary {
  id: string;
  planTitle: string;
  paidAmount: number;
  status: string;
  endDate: string;
}

export interface ClinicProfileProps {
  initialData?: {
    id: string;
    name?: string;
    managerName?: string;
    registerPhone?: string;
    officePhone?: string;
    secondaryPhone?: string;
    postalCode?: string;
    medicalCouncilCode?: string;
    province?: string;
    city?: string;
    address?: string;
    website?: string;
    instagram?: string;
    logo?: string;
    currentPlan?: PlanTier;
    daysRemaining?: number;
    smsBalance?: number;
    socials?: {
      instagram?: { handle: string; phone: string };
      telegram?: { channel: string; phone: string };
      bale?: { channel: string; phone: string };
      rubika?: { channel: string; phone: string };
      eitaa?: { channel: string; phone: string };
    };
    tickets?: ClinicTicketSummary[];
    smsLogs?: ClinicSmsSummary[];
    subscriptions?: ClinicSubscriptionSummary[];
  };
}

const TAB_TRIGGER_CLASS =
  "gap-2 text-xs rounded-lg px-4 text-muted-foreground transition-colors hover:text-foreground data-[active]:bg-background data-[active]:text-foreground data-[active]:shadow-xs data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-xs";

export function ClinicProfile({ initialData }: ClinicProfileProps) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();

  const [selectedProvince, setSelectedProvince] = React.useState(
    initialData?.province || "تهران"
  );
  const [selectedCity, setSelectedCity] = React.useState(
    initialData?.city || "تهران"
  );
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

  const [socials, setSocials] = React.useState({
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

  const [modules, setModules] = React.useState({
    storage: { enabled: true, usage: "فضای ابری کلینیک", plan: "حرفه‌ای" },
    sms: {
      enabled: true,
      usage: `${(initialData?.smsBalance ?? 0).toLocaleString(
        "fa-IR"
      )} پیامک مانده`,
      plan: "کاوه نگار",
    },
    voiceAssistant: { enabled: false, usage: "دستیار صوتی", plan: "غیرفعال" },
    socialAssistant: {
      enabled: false,
      usage: "شبکه‌های اجتماعی",
      plan: "غیرفعال",
    },
    dataExport: { enabled: true, usage: "خروجی اکسل و JSON", plan: "فعال" },
    commission: { enabled: true, usage: "کمیسیون و پرکیس", plan: "فعال" },
    callCenter: { enabled: false, usage: "کال‌سنتر", plan: "غیرفعال" },
    smartFollowup: { enabled: true, usage: "پیام‌های مراقبتی", plan: "فعال" },
  });

  const toggleModule = (key: keyof typeof modules) => {
    setModules((prev) => ({
      ...prev,
      [key]: { ...prev[key], enabled: !prev[key].enabled },
    }));
  };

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
        province: selectedProvince,
        city: selectedCity,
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
      <Card className="border-border/60 shadow-xs bg-card/60 backdrop-blur-sm">
        <CardContent className="p-4 sm:p-6 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Avatar className="h-16 w-16 rounded-2xl border-2 border-primary/20 shadow-xs">
              <AvatarImage src="/placeholder-clinic.png" alt={clinicName} />
              <AvatarFallback className="rounded-2xl text-lg font-bold bg-primary/10 text-primary">
                {clinicName.charAt(0)}
              </AvatarFallback>
            </Avatar>
            <div className="space-y-1 text-right">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold tracking-tight">{clinicName}</h2>
                <Badge
                  variant="outline"
                  className="bg-emerald-500/10 text-emerald-600 border-0 text-xs"
                >
                  شارژ پیامک: {(initialData?.smsBalance ?? 0).toLocaleString("fa-IR")} عدد
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground flex items-center gap-1.5 flex-wrap">
                <User className="h-3.5 w-3.5" />
                <span>مدیر مرکز: {managerName}</span>
                {registerPhone && (
                  <>
                    <span>•</span>
                    <Phone className="h-3.5 w-3.5" />
                    <span dir="ltr">{registerPhone}</span>
                  </>
                )}
                <span>•</span>
                <MapPin className="h-3.5 w-3.5" />
                <span>
                  {selectedProvince}، {selectedCity}
                </span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" className="gap-1.5 text-xs">
              <ExternalLink className="h-3.5 w-3.5" />
              ورود به پنل کلینیک
            </Button>
            <Button
              size="sm"
              disabled={isPending}
              onClick={handleSaveAll}
              className="gap-1.5 text-xs"
            >
              <Save className="h-3.5 w-3.5" />
              {isPending ? "در حال ذخیره..." : "ذخیره تغییرات"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="info" dir="rtl" className="w-full">
        <div className="flex justify-center w-full mb-6">
          <TabsList className="h-11 p-1 bg-muted/70 border border-border/60 rounded-xl max-w-full overflow-x-auto justify-start sm:justify-center gap-1 [&_[data-slot=tabs-indicator]]:hidden">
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

        <TabsContent value="info" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="lg:col-span-2 border-border/60 shadow-xs">
              <CardHeader className="pb-3 border-b border-border/40">
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-primary" />
                  مشخصات پایه و موقعیت مکانی
                </CardTitle>
                <CardDescription className="text-xs">
                  اطلاعات رسمی، تماس و لوکیشن مرکز درمانی
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 pt-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">
                      نام کلینیک / مرکز درمانی
                    </label>
                    <Input
                      value={clinicName}
                      onChange={(e) => setClinicName(e.target.value)}
                      className="text-xs bg-muted/30"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">
                      نام و نام خانوادگی مدیر
                    </label>
                    <Input
                      value={managerName}
                      onChange={(e) => setManagerName(e.target.value)}
                      className="text-xs bg-muted/30"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">
                      شماره تماس ثبت‌نام (مدیر)
                    </label>
                    <Input
                      value={registerPhone}
                      onChange={(e) => setRegisterPhone(e.target.value)}
                      dir="ltr"
                      className="text-xs font-mono bg-muted/30"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">
                      شماره تماس ثابت مطب / کلینیک
                    </label>
                    <Input
                      value={officePhone}
                      onChange={(e) => setOfficePhone(e.target.value)}
                      dir="ltr"
                      className="text-xs font-mono bg-muted/30"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">
                      شماره تماس دوم
                    </label>
                    <Input
                      value={secondaryPhone}
                      onChange={(e) => setSecondaryPhone(e.target.value)}
                      dir="ltr"
                      className="text-xs font-mono bg-muted/30"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">
                      کد نظام پزشکی / پروانه
                    </label>
                    <Input
                      value={medicalCouncilCode}
                      onChange={(e) => setMedicalCouncilCode(e.target.value)}
                      dir="ltr"
                      className="text-xs font-mono bg-muted/30"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">
                      استان
                    </label>
                    <Input
                      value={selectedProvince}
                      onChange={(e) => setSelectedProvince(e.target.value)}
                      placeholder="استان"
                      className="h-9 text-xs bg-muted/30"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">
                      شهر
                    </label>
                    <Input
                      value={selectedCity}
                      onChange={(e) => setSelectedCity(e.target.value)}
                      placeholder="شهر"
                      className="h-9 text-xs bg-muted/30"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">
                      کد پستی
                    </label>
                    <Input
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                      dir="ltr"
                      placeholder="کد پستی"
                      className="h-9 text-xs font-mono bg-muted/30"
                    />
                  </div>
                </div>

                <div className="space-y-1.5 pt-2">
                  <label className="text-xs font-medium text-foreground">
                    نشانی دقیق پستی
                  </label>
                  <Input
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="text-xs bg-muted/30"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground">
                    آدرس وب‌سایت رسمی
                  </label>
                  <Input
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    dir="ltr"
                    className="text-xs font-mono bg-muted/30"
                  />
                </div>
              </CardContent>
            </Card>

            <Card className="border-border/60 shadow-xs flex flex-col justify-between">
              <div>
                <CardHeader className="pb-3 border-b border-border/40">
                  <CardTitle className="text-base font-semibold">
                    لوگو و نشان تجاری
                  </CardTitle>
                  <CardDescription className="text-xs">
                    درج در سربرگ نسخ و پیامک‌ها
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col items-center justify-center p-6 space-y-4">
                  <div className="h-32 w-32 rounded-2xl border-2 border-dashed border-border flex items-center justify-center bg-muted/20">
                    <Building2 className="h-10 w-10 text-muted-foreground" />
                  </div>
                  <Button variant="outline" size="sm" className="text-xs">
                    انتخاب تصویر جدید
                  </Button>
                </CardContent>
              </div>
              <CardFooter className="border-t border-border/40 p-4 bg-muted/20 text-xs text-muted-foreground flex justify-between">
                <span>شناسه کلینیک:</span>
                <span className="font-mono text-xs">{initialData?.id}</span>
              </CardFooter>
            </Card>
          </div>

          <Card className="border-border/60 shadow-xs">
            <CardHeader className="pb-3 border-b border-border/40">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Share2 className="h-4 w-4 text-primary" />
                شبکه‌های اجتماعی و کانال‌های اطلاع‌رسانی
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 pt-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-3.5 rounded-lg border border-border/60 bg-muted/20 space-y-2">
                  <div className="font-semibold text-xs text-pink-600">
                    اینستاگرام
                  </div>
                  <Input
                    value={socials.instagram.handle}
                    onChange={(e) =>
                      setSocials({
                        ...socials,
                        instagram: {
                          ...socials.instagram,
                          handle: e.target.value,
                        },
                      })
                    }
                    dir="ltr"
                    className="text-xs font-mono h-8 bg-background"
                    placeholder="@username"
                  />
                  <Input
                    value={socials.instagram.phone}
                    onChange={(e) =>
                      setSocials({
                        ...socials,
                        instagram: {
                          ...socials.instagram,
                          phone: e.target.value,
                        },
                      })
                    }
                    dir="ltr"
                    className="text-xs font-mono h-8 bg-background"
                    placeholder="0912..."
                  />
                </div>

                <div className="p-3.5 rounded-lg border border-border/60 bg-muted/20 space-y-2">
                  <div className="font-semibold text-xs text-sky-600">
                    کانال تلگرام
                  </div>
                  <Input
                    value={socials.telegram.channel}
                    onChange={(e) =>
                      setSocials({
                        ...socials,
                        telegram: {
                          ...socials.telegram,
                          channel: e.target.value,
                        },
                      })
                    }
                    dir="ltr"
                    className="text-xs font-mono h-8 bg-background"
                    placeholder="@channel"
                  />
                  <Input
                    value={socials.telegram.phone}
                    onChange={(e) =>
                      setSocials({
                        ...socials,
                        telegram: {
                          ...socials.telegram,
                          phone: e.target.value,
                        },
                      })
                    }
                    dir="ltr"
                    className="text-xs font-mono h-8 bg-background"
                    placeholder="0912..."
                  />
                </div>

                <div className="p-3.5 rounded-lg border border-border/60 bg-muted/20 space-y-2">
                  <div className="font-semibold text-xs text-emerald-600">
                    پیام‌رسان بله
                  </div>
                  <Input
                    value={socials.bale.channel}
                    onChange={(e) =>
                      setSocials({
                        ...socials,
                        bale: { ...socials.bale, channel: e.target.value },
                      })
                    }
                    dir="ltr"
                    className="text-xs font-mono h-8 bg-background"
                    placeholder="ble.ir/channel"
                  />
                  <Input
                    value={socials.bale.phone}
                    onChange={(e) =>
                      setSocials({
                        ...socials,
                        bale: { ...socials.bale, phone: e.target.value },
                      })
                    }
                    dir="ltr"
                    className="text-xs font-mono h-8 bg-background"
                    placeholder="0912..."
                  />
                </div>

                <div className="p-3.5 rounded-lg border border-border/60 bg-muted/20 space-y-2">
                  <div className="font-semibold text-xs text-purple-600">
                    کانال روبیکا
                  </div>
                  <Input
                    value={socials.rubika.channel}
                    onChange={(e) =>
                      setSocials({
                        ...socials,
                        rubika: { ...socials.rubika, channel: e.target.value },
                      })
                    }
                    dir="ltr"
                    className="text-xs font-mono h-8 bg-background"
                    placeholder="rubika.ir/channel"
                  />
                  <Input
                    value={socials.rubika.phone}
                    onChange={(e) =>
                      setSocials({
                        ...socials,
                        rubika: { ...socials.rubika, phone: e.target.value },
                      })
                    }
                    dir="ltr"
                    className="text-xs font-mono h-8 bg-background"
                    placeholder="0912..."
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="plans" className="space-y-6">
          <Card className="border-border/60 shadow-xs border-primary/20 bg-primary/5">
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-primary" />
                  اشتراک، تمدید و شارژ بسته پیامکی مرکز
                </CardTitle>
                <CardDescription className="text-xs">
                  تعیین پلن فعال، افزودن روز اشتراک و شارژ تعداد پیامک کلینیک
                </CardDescription>
              </div>
              <Badge className="bg-primary text-primary-foreground text-xs px-3 py-1">
                {currentPlan}
              </Badge>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
                <div className="p-3 rounded-lg bg-background border border-border/60">
                  <div className="text-xs text-muted-foreground">
                    روزهای فعال باقیمانده
                  </div>
                  <div className="text-2xl font-bold mt-1 text-foreground">
                    {(initialData?.daysRemaining ?? 0).toLocaleString("fa-IR")} روز
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <Input
                      type="number"
                      value={addDays}
                      onChange={(e) => setAddDays(e.target.value)}
                      className="h-8 text-xs"
                      dir="ltr"
                    />
                    <span className="text-[11px] text-muted-foreground">
                      افزودن روز
                    </span>
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-background border border-border/60">
                  <div className="text-xs text-muted-foreground">
                    شارژ فعلی پیامک (تعداد پیامک)
                  </div>
                  <div className="text-2xl font-bold mt-1 text-foreground">
                    {(initialData?.smsBalance ?? 0).toLocaleString("fa-IR")}
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <Input
                      type="number"
                      value={addSmsCount}
                      onChange={(e) => setAddSmsCount(e.target.value)}
                      className="h-8 text-xs"
                      dir="ltr"
                    />
                    <span className="text-[11px] text-muted-foreground">
                      افزودن پیامک
                    </span>
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-background border border-border/60 flex flex-col justify-between">
                  <div className="text-xs text-muted-foreground">تغییر پلن</div>
                  <div className="flex gap-1.5 mt-2">
                    <Button
                      type="button"
                      size="sm"
                      variant={currentPlan === "CLINIC" ? "default" : "outline"}
                      className="text-xs flex-1 h-8"
                      onClick={() => setCurrentPlan("CLINIC")}
                    >
                      کلینیک
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={currentPlan === "OFFICE" ? "default" : "outline"}
                      className="text-xs flex-1 h-8"
                      onClick={() => setCurrentPlan("OFFICE")}
                    >
                      مطب
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={currentPlan === "FREE" ? "default" : "outline"}
                      className="text-xs flex-1 h-8"
                      onClick={() => setCurrentPlan("FREE")}
                    >
                      رایگان
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="border-border/60 shadow-xs flex flex-col justify-between">
              <CardHeader className="p-4 pb-2">
                <div className="flex items-center justify-between">
                  <div className="h-8 w-8 rounded-lg bg-purple-500/10 text-purple-600 flex items-center justify-center">
                    <HardDrive className="h-4 w-4" />
                  </div>
                  <Switch
                    checked={modules.storage.enabled}
                    onCheckedChange={() => toggleModule("storage")}
                  />
                </div>
                <CardTitle className="text-sm font-semibold mt-2">
                  فضای ذخیره‌سازی ابری
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-1 space-y-2">
                <div className="text-xs font-medium">{modules.storage.usage}</div>
                <Progress value={65} className="h-1.5" />
              </CardContent>
              <CardFooter className="p-3 pt-0">
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full text-xs h-7 gap-1"
                >
                  <Sliders className="h-3 w-3" />
                  مدیریت سهمیه
                </Button>
              </CardFooter>
            </Card>

            <Card className="border-border/60 shadow-xs flex flex-col justify-between">
              <CardHeader className="p-4 pb-2">
                <div className="flex items-center justify-between">
                  <div className="h-8 w-8 rounded-lg bg-blue-500/10 text-blue-600 flex items-center justify-center">
                    <MessageSquare className="h-4 w-4" />
                  </div>
                  <Switch
                    checked={modules.sms.enabled}
                    onCheckedChange={() => toggleModule("sms")}
                  />
                </div>
                <CardTitle className="text-sm font-semibold mt-2">
                  ماژول پیامک و OTP
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-1 space-y-2">
                <div className="text-xs font-medium">{modules.sms.usage}</div>
                <Progress value={80} className="h-1.5" />
              </CardContent>
              <CardFooter className="p-3 pt-0">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleSaveAll}
                  className="w-full text-xs h-7 gap-1"
                >
                  <Sliders className="h-3 w-3" />
                  ثبت شارژ پیامک
                </Button>
              </CardFooter>
            </Card>

            <Card className="border-border/60 shadow-xs flex flex-col justify-between">
              <CardHeader className="p-4 pb-2">
                <div className="flex items-center justify-between">
                  <div className="h-8 w-8 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
                    <Mic className="h-4 w-4" />
                  </div>
                  <Switch
                    checked={modules.voiceAssistant.enabled}
                    onCheckedChange={() => toggleModule("voiceAssistant")}
                  />
                </div>
                <CardTitle className="text-sm font-semibold mt-2">
                  دستیار صوتی AI
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-1 space-y-2">
                <div className="text-xs font-medium">
                  {modules.voiceAssistant.usage}
                </div>
              </CardContent>
              <CardFooter className="p-3 pt-0">
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full text-xs h-7 gap-1"
                >
                  <Sliders className="h-3 w-3" />
                  تنظیمات صدا
                </Button>
              </CardFooter>
            </Card>

            <Card className="border-border/60 shadow-xs flex flex-col justify-between">
              <CardHeader className="p-4 pb-2">
                <div className="flex items-center justify-between">
                  <div className="h-8 w-8 rounded-lg bg-pink-500/10 text-pink-600 flex items-center justify-center">
                    <Bot className="h-4 w-4" />
                  </div>
                  <Switch
                    checked={modules.socialAssistant.enabled}
                    onCheckedChange={() => toggleModule("socialAssistant")}
                  />
                </div>
                <CardTitle className="text-sm font-semibold mt-2">
                  دستیار شبکه‌های اجتماعی
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-1 space-y-2">
                <div className="text-xs font-medium">
                  {modules.socialAssistant.usage}
                </div>
              </CardContent>
              <CardFooter className="p-3 pt-0">
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full text-xs h-7 gap-1"
                >
                  <Sliders className="h-3 w-3" />
                  سناریوی ربات
                </Button>
              </CardFooter>
            </Card>

            <Card className="border-border/60 shadow-xs flex flex-col justify-between">
              <CardHeader className="p-4 pb-2">
                <div className="flex items-center justify-between">
                  <div className="h-8 w-8 rounded-lg bg-amber-500/10 text-amber-600 flex items-center justify-center">
                    <Database className="h-4 w-4" />
                  </div>
                  <Switch
                    checked={modules.dataExport.enabled}
                    onCheckedChange={() => toggleModule("dataExport")}
                  />
                </div>
                <CardTitle className="text-sm font-semibold mt-2">
                  خروجی کامل داده‌ها
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-1 space-y-2">
                <div className="text-xs font-medium">
                  {modules.dataExport.usage}
                </div>
              </CardContent>
              <CardFooter className="p-3 pt-0">
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full text-xs h-7 gap-1"
                >
                  <FileSpreadsheet className="h-3 w-3" />
                  تنظیم خروجی
                </Button>
              </CardFooter>
            </Card>

            <Card className="border-border/60 shadow-xs flex flex-col justify-between">
              <CardHeader className="p-4 pb-2">
                <div className="flex items-center justify-between">
                  <div className="h-8 w-8 rounded-lg bg-teal-500/10 text-teal-600 flex items-center justify-center">
                    <Calculator className="h-4 w-4" />
                  </div>
                  <Switch
                    checked={modules.commission.enabled}
                    onCheckedChange={() => toggleModule("commission")}
                  />
                </div>
                <CardTitle className="text-sm font-semibold mt-2">
                  کمیسیون و پرکیس
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-1 space-y-2">
                <div className="text-xs font-medium">
                  {modules.commission.usage}
                </div>
              </CardContent>
              <CardFooter className="p-3 pt-0">
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full text-xs h-7 gap-1"
                >
                  <Sliders className="h-3 w-3" />
                  فرمول درصدها
                </Button>
              </CardFooter>
            </Card>

            <Card className="border-border/60 shadow-xs flex flex-col justify-between">
              <CardHeader className="p-4 pb-2">
                <div className="flex items-center justify-between">
                  <div className="h-8 w-8 rounded-lg bg-indigo-500/10 text-indigo-600 flex items-center justify-center">
                    <Headphones className="h-4 w-4" />
                  </div>
                  <Switch
                    checked={modules.callCenter.enabled}
                    onCheckedChange={() => toggleModule("callCenter")}
                  />
                </div>
                <CardTitle className="text-sm font-semibold mt-2">
                  کال‌سنتر و ویپ ابری
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-1 space-y-2">
                <div className="text-xs font-medium">
                  {modules.callCenter.usage}
                </div>
              </CardContent>
              <CardFooter className="p-3 pt-0">
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full text-xs h-7 gap-1"
                >
                  <Sliders className="h-3 w-3" />
                  تنظیمات سانترال
                </Button>
              </CardFooter>
            </Card>

            <Card className="border-border/60 shadow-xs flex flex-col justify-between">
              <CardHeader className="p-4 pb-2">
                <div className="flex items-center justify-between">
                  <div className="h-8 w-8 rounded-lg bg-orange-500/10 text-orange-600 flex items-center justify-center">
                    <BellRing className="h-4 w-4" />
                  </div>
                  <Switch
                    checked={modules.smartFollowup.enabled}
                    onCheckedChange={() => toggleModule("smartFollowup")}
                  />
                </div>
                <CardTitle className="text-sm font-semibold mt-2">
                  پیگیری هوشمند درمان
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-1 space-y-2">
                <div className="text-xs font-medium">
                  {modules.smartFollowup.usage}
                </div>
              </CardContent>
              <CardFooter className="p-3 pt-0">
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full text-xs h-7 gap-1"
                >
                  <Sliders className="h-3 w-3" />
                  تقویم سناریو
                </Button>
              </CardFooter>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="tickets" className="space-y-3">
          {tickets.length === 0 ? (
            <Card className="border-border/60 shadow-xs p-6 text-center text-xs text-muted-foreground">
              تیکتی برای این مرکز ثبت نشده است.
            </Card>
          ) : (
            tickets.map((t) => (
              <Card key={t.id} className="border-border/60 shadow-xs p-4">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-bold text-sm">{t.subject}</div>
                    <div className="text-muted-foreground mt-0.5">
                      واحد: {t.department} • آخرین بروزرسانی:{" "}
                      {formatJalali(new Date(t.updatedAt))}
                    </div>
                  </div>
                  <Badge variant="outline">{t.status}</Badge>
                </div>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="logs" className="space-y-3">
          {smsLogs.length === 0 ? (
            <Card className="border-border/60 shadow-xs p-6 text-center text-xs text-muted-foreground">
              گزارش پیامکی برای این مرکز ثبت نشده است.
            </Card>
          ) : (
            smsLogs.map((log) => (
              <Card key={log.id} className="border-border/60 shadow-xs p-4">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-bold">{log.title}</div>
                    <div className="text-muted-foreground mt-0.5 font-mono" dir="ltr">
                      {log.mobileNumber} • {log.partsCount} پیامک
                    </div>
                  </div>
                  <Badge variant="secondary">{log.status}</Badge>
                </div>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="payments" className="space-y-3">
          {subscriptions.length === 0 ? (
            <Card className="border-border/60 shadow-xs p-6 text-center text-xs text-muted-foreground">
              سابقه اشتراک و پرداختی برای این مرکز ثبت نشده است.
            </Card>
          ) : (
            subscriptions.map((sub) => (
              <Card key={sub.id} className="border-border/60 shadow-xs p-4">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-bold">{sub.planTitle}</div>
                    <div className="text-muted-foreground mt-0.5">
                      مبلغ: {sub.paidAmount.toLocaleString("fa-IR")} ریال • انقضا:{" "}
                      {formatJalali(new Date(sub.endDate))}
                    </div>
                  </div>
                  <Badge variant="outline">{sub.status}</Badge>
                </div>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="discounts">
          <Card className="border-border/60 shadow-xs p-6 text-center text-xs text-muted-foreground">
            مدیریت کدهای تخفیف اختصاصی مرکز در نسخه بعدی فعال می‌شود.
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
