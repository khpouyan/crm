// components/admin-dashboard/clinic-profile/ClinicInfoTab.tsx
"use client";

import * as React from "react";
import { Building2, Share2, Save } from "lucide-react";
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
import {
  CitySelector,
  type CitySelectorValue,
} from "@/components/ui/city-selector";
import { persianProvinces } from "@/lib/localization/persian-provinces";
import type { ClinicSocials } from "./types";

interface ClinicInfoTabProps {
  clinicId?: string;
  clinicName: string;
  setClinicName: (v: string) => void;
  managerName: string;
  setManagerName: (v: string) => void;
  registerPhone: string;
  setRegisterPhone: (v: string) => void;
  officePhone: string;
  setOfficePhone: (v: string) => void;
  secondaryPhone: string;
  setSecondaryPhone: (v: string) => void;
  medicalCouncilCode: string;
  setMedicalCouncilCode: (v: string) => void;
  province: string;
  setProvince: (v: string) => void;
  city: string;
  setCity: (v: string) => void;
  postalCode: string;
  setPostalCode: (v: string) => void;
  address: string;
  setAddress: (v: string) => void;
  website: string;
  setWebsite: (v: string) => void;
  socials: ClinicSocials;
  setSocials: React.Dispatch<React.SetStateAction<ClinicSocials>>;
  isSaving: boolean;
  onSaveInfo: () => void;
}

function resolveLocationValue(
  provinceName: string,
  cityName: string
): CitySelectorValue {
  const cleanProvince = provinceName.trim();
  const cleanCity = cityName.trim();

  if (!cleanProvince) {
    return { province: null, city: null };
  }

  const matchedProvince =
    persianProvinces.find(
      (p) => p.name === cleanProvince || String(p.id) === cleanProvince
    ) ?? null;

  if (!matchedProvince || !cleanCity) {
    return { province: matchedProvince, city: null };
  }

  const matchedCity =
    matchedProvince.cities.find(
      (c) => c.name === cleanCity || String(c.id) === cleanCity
    ) ?? null;

  return { province: matchedProvince, city: matchedCity };
}

export function ClinicInfoTab(props: ClinicInfoTabProps) {
  const {
    clinicId,
    clinicName,
    setClinicName,
    managerName,
    setManagerName,
    registerPhone,
    setRegisterPhone,
    officePhone,
    setOfficePhone,
    secondaryPhone,
    setSecondaryPhone,
    medicalCouncilCode,
    setMedicalCouncilCode,
    province,
    setProvince,
    city,
    setCity,
    postalCode,
    setPostalCode,
    address,
    setAddress,
    website,
    setWebsite,
    socials,
    setSocials,
    isSaving,
    onSaveInfo,
  } = props;

  const locationValue = React.useMemo(
    () => resolveLocationValue(province, city),
    [province, city]
  );

  function handleLocationChange(next: CitySelectorValue) {
    setProvince(next.province?.name || "");
    setCity(next.city?.name || "");
  }

  return (
    <div className="space-y-6">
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

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 items-end">
              <div className="sm:col-span-2">
                <CitySelector
                  value={locationValue}
                  onValueChange={handleLocationChange}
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
            <span className="font-mono text-xs">{clinicId}</span>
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
                    instagram: { ...socials.instagram, handle: e.target.value },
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
                    instagram: { ...socials.instagram, phone: e.target.value },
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
                    telegram: { ...socials.telegram, channel: e.target.value },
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
                    telegram: { ...socials.telegram, phone: e.target.value },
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
        <CardFooter className="border-t border-border/40 pt-4 flex justify-end">
          <Button
            type="button"
            size="sm"
            disabled={isSaving}
            onClick={onSaveInfo}
            className="gap-1.5 text-xs"
          >
            <Save className="h-3.5 w-3.5" />
            {isSaving ? "در حال ذخیره اطلاعات..." : "ذخیره اطلاعات کلینیک"}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
