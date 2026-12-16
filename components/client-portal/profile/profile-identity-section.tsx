"use client";

import { CheckIcon, CircleAlertIcon, User, X } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DatePicker } from "@/components/ui/date-picker";
import {
  CitySelector,
  type CitySelectorValue,
} from "@/components/ui/city-selector";
import { normalizePersianDigits } from "@/lib/core/normalize-persian-digits";
import { isValidNationalId } from "@/lib/localization/national-id";
import { isValidPostalCode } from "@/lib/localization/postal-code";
import { toPersianDigits } from "@/lib/localization/persian-date";

interface ProfileIdentitySectionProps {
  fullName: string;
  onFullNameChange: (v: string) => void;
  nationalId: string;
  onNationalIdChange: (v: string) => void;
  gender: string;
  onGenderChange: (v: string) => void;
  birthDate: Date | null;
  onBirthDateChange: (v: Date | null) => void;
  location: CitySelectorValue;
  onLocationChange: (v: CitySelectorValue) => void;
  postalCode: string;
  onPostalCodeChange: (v: string) => void;
  address: string;
  onAddressChange: (v: string) => void;
  disabled?: boolean;
}

const GENDER_OPTIONS = [
  { value: "NONE", label: "انتخاب نشده" },
  { value: "FEMALE", label: "خانم" },
  { value: "MALE", label: "آقا" },
];

export function ProfileIdentitySection({
  fullName,
  onFullNameChange,
  nationalId,
  onNationalIdChange,
  gender,
  onGenderChange,
  birthDate,
  onBirthDateChange,
  location,
  onLocationChange,
  postalCode,
  onPostalCodeChange,
  address,
  onAddressChange,
  disabled,
}: ProfileIdentitySectionProps) {
  const cleanNid = normalizePersianDigits(nationalId).replace(/\D/g, "").slice(0, 10);
  const nidComplete = cleanNid.length === 10;
  const nidValid = nidComplete && isValidNationalId(cleanNid, { checkPrefix: false });

  const cleanPostal = normalizePersianDigits(postalCode).replace(/\D/g, "").slice(0, 10);
  const postalComplete = cleanPostal.length === 10;
  const postalValid = postalComplete && isValidPostalCode(cleanPostal);

  return (
    <Card className="border-border/80 shadow-none">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base font-semibold">
          <User className="size-4 text-primary" />
          اطلاعات هویتی و سکونت
        </CardTitle>
        <CardDescription>
          با ذخیره این اطلاعات، پرونده شما در تمام کلینیک‌ها به‌صورت خودکار به‌روزرسانی می‌شود.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <FieldGroup className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="profile-fullname">نام و نام خانوادگی</FieldLabel>
            <Input
              id="profile-fullname"
              value={fullName}
              onChange={(e) => onFullNameChange(e.target.value)}
              placeholder="مثال: سارا محمدی"
              disabled={disabled}
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="profile-nid">کد ملی</FieldLabel>
            <InputGroup className="h-10" dir="ltr">
              <InputGroupInput
                id="profile-nid"
                dir="ltr"
                inputMode="numeric"
                maxLength={10}
                value={toPersianDigits(cleanNid)}
                onChange={(e) =>
                  onNationalIdChange(
                    normalizePersianDigits(e.target.value).replace(/\D/g, "").slice(0, 10)
                  )
                }
                placeholder="۰۰۱۲۳۴۵۶۷۸"
                aria-invalid={nidComplete && !nidValid}
                className="font-mono tracking-wide"
                disabled={disabled}
              />
              {nidComplete && (
                <InputGroupAddon align="inline-end">
                  {nidValid ? (
                    <CheckIcon className="size-4 text-emerald-600" aria-label="کد ملی معتبر" />
                  ) : (
                    <CircleAlertIcon className="size-4 text-destructive" aria-label="کد ملی نامعتبر" />
                  )}
                </InputGroupAddon>
              )}
            </InputGroup>
            {nidComplete && !nidValid && (
              <FieldDescription className="text-destructive">
                کد ملی واردشده نامعتبر است.
              </FieldDescription>
            )}
          </Field>

          <Field>
            <FieldLabel>جنسیت</FieldLabel>
            <Select
              value={gender}
              items={GENDER_OPTIONS}
              onValueChange={(val) => onGenderChange(val || "NONE")}
              disabled={disabled}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="انتخاب جنسیت" />
              </SelectTrigger>
              <SelectContent>
                {GENDER_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <Field>
            <FieldLabel>تاریخ تولد (شمسی)</FieldLabel>
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <DatePicker
                  calendarType="shamsi"
                  value={birthDate}
                  onValueChange={onBirthDateChange}
                  placeholder="انتخاب تاریخ تولد"
                  className="w-full"
                  disabled={disabled}
                  calendarProps={{
                    captionLayout: "dropdown",
                    startMonth: new Date(1940, 0),
                    endMonth: new Date(),
                  }}
                />
              </div>
              {birthDate && !disabled && (
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="size-9 shrink-0 text-muted-foreground hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
                  onClick={() => onBirthDateChange(null)}
                  title="پاک کردن تاریخ تولد"
                >
                  <X className="size-4" />
                </Button>
              )}
            </div>
          </Field>

          <Field className="sm:col-span-2">
            <FieldLabel>استان و شهر</FieldLabel>
            <CitySelector
              value={location}
              onValueChange={onLocationChange}
              disabled={disabled}
              className="w-full"
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="profile-postal-code">کد پستی (جهت ارسال مرسوله)</FieldLabel>
            <InputGroup className="h-10" dir="ltr">
              <InputGroupInput
                id="profile-postal-code"
                dir="ltr"
                inputMode="numeric"
                maxLength={10}
                value={toPersianDigits(cleanPostal)}
                onChange={(e) =>
                  onPostalCodeChange(
                    normalizePersianDigits(e.target.value).replace(/\D/g, "").slice(0, 10)
                  )
                }
                placeholder="۱۲۳۴۵۶۷۸۹۰"
                aria-invalid={postalComplete && !postalValid}
                className="font-mono tracking-wide"
                disabled={disabled}
              />
              {postalComplete && (
                <InputGroupAddon align="inline-end">
                  {postalValid ? (
                    <CheckIcon className="size-4 text-emerald-600" aria-label="کد پستی معتبر" />
                  ) : (
                    <CircleAlertIcon className="size-4 text-destructive" aria-label="کد پستی نامعتبر" />
                  )}
                </InputGroupAddon>
              )}
            </InputGroup>
            {postalComplete && !postalValid && (
              <FieldDescription className="text-destructive">
                کد پستی باید ۱۰ رقم باشد و با صفر شروع نشود.
              </FieldDescription>
            )}
          </Field>

          <Field className="sm:col-span-2">
            <FieldLabel htmlFor="profile-address">آدرس کامل</FieldLabel>
            <Textarea
              id="profile-address"
              rows={2}
              value={address}
              onChange={(e) => onAddressChange(e.target.value)}
              placeholder="آدرس محل سکونت یا تحویل مرسوله (اختیاری)"
              disabled={disabled}
            />
          </Field>
        </FieldGroup>
      </CardContent>
    </Card>
  );
}
