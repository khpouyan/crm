"use client";

import { HeartPulse } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { normalizePersianDigits } from "@/lib/core/normalize-persian-digits";
import { toPersianDigits } from "@/lib/localization/persian-date";

export const PORTAL_MEDICAL_CONDITIONS = [
  { key: "DIABETES", label: "دیابت" },
  { key: "HEART_DISEASE", label: "ناراحتی قلبی" },
  { key: "HYPERTENSION", label: "فشار خون" },
  { key: "THYROID", label: "مشکلات تیروئیدی" },
  { key: "GASTROINTESTINAL", label: "مشکلات گوارشی" },
  { key: "ABDOMINAL_PAIN", label: "دردهای شکمی" },
  { key: "HORMONAL", label: "اختلالات هورمونی" },
  { key: "HIV", label: "HIV" },
  { key: "LIVER", label: "مشکلات کبدی" },
  { key: "ALLERGY", label: "آلرژی" },
  { key: "NEURO_PSYCH", label: "اختلالات عصبی یا روانی" },
  { key: "KIDNEY", label: "مشکلات کلیوی" },
  { key: "BLOOD_LIPIDS", label: "چربی خون" },
  { key: "HEARING_AID", label: "سمعک" },
] as const;

export interface MedicalProfileState {
  conditions: string[];
  hasSpecialDisease: boolean;
  specialDisease: string;
  hasSurgeryHistory: boolean;
  surgeryCount: string;
  hasAllergies: boolean;
  allergies: string;
  hasMedications: boolean;
  medications: string;
  hasCosmeticHistory: boolean;
  cosmeticHistory: string;
  heightCm: string;
  weightKg: string;
  notes: string;
}

interface ProfileMedicalSectionProps {
  value: MedicalProfileState;
  onChange: (next: MedicalProfileState) => void;
  disabled?: boolean;
}

export function ProfileMedicalSection({
  value,
  onChange,
  disabled,
}: ProfileMedicalSectionProps) {
  const toggleCondition = (key: string) => {
    const exists = value.conditions.includes(key);
    const next = exists
      ? value.conditions.filter((k) => k !== key)
      : [...value.conditions, key];
    onChange({ ...value, conditions: next });
  };

  return (
    <Card className="border-border/80 shadow-none">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base font-semibold">
          <HeartPulse className="size-4 text-rose-500" />
          پرونده و سوابق پزشکی
        </CardTitle>
        <CardDescription>
          این اطلاعات با پرونده پزشکی شما در کلینیک‌ها همگام می‌شود. در صورت داشتن هر مورد، گزینه آن را فعال کنید تا فیلد توضیحات باز شود.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* بیماری‌های زمینه‌ای */}
        <div className="space-y-2.5">
          <p className="text-xs font-semibold text-foreground">
            بیماری‌های زمینه‌ای (در صورت وجود علامت بزنید):
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {PORTAL_MEDICAL_CONDITIONS.map((item) => {
              const checked = value.conditions.includes(item.key);
              return (
                <label
                  key={item.key}
                  className={`flex cursor-pointer items-center gap-2 rounded-lg border p-2.5 text-xs transition-colors ${
                    checked
                      ? "border-primary bg-primary/5 font-medium"
                      : "border-border/70 hover:bg-muted/40"
                  }`}
                >
                  <Checkbox
                    disabled={disabled}
                    checked={checked}
                    onCheckedChange={() => toggleCondition(item.key)}
                  />
                  <span>{item.label}</span>
                </label>
              );
            })}
          </div>
        </div>

        {/* سوالات بله/خیر با فیلدهای بازشونده */}
        <FieldGroup className="space-y-3">
          {/* بیماری خاص */}
          <div className="rounded-xl border border-border/70 p-3.5">
            <div className="flex items-center justify-between gap-3">
              <FieldLabel htmlFor="sw-special-disease" className="cursor-pointer text-sm">
                آیا بیماری خاص دارید؟
              </FieldLabel>
              <Switch
                id="sw-special-disease"
                checked={value.hasSpecialDisease}
                disabled={disabled}
                onCheckedChange={(checked) =>
                  onChange({
                    ...value,
                    hasSpecialDisease: checked,
                    specialDisease: checked ? value.specialDisease : "",
                  })
                }
              />
            </div>
            {value.hasSpecialDisease && (
              <div className="mt-3">
                <Textarea
                  rows={2}
                  disabled={disabled}
                  value={value.specialDisease}
                  onChange={(e) =>
                    onChange({ ...value, specialDisease: e.target.value })
                  }
                  placeholder="نام بیماری خاص و توضیحات لازم را وارد کنید..."
                />
              </div>
            )}
          </div>

          {/* سابقه جراحی */}
          <div className="rounded-xl border border-border/70 p-3.5">
            <div className="flex items-center justify-between gap-3">
              <FieldLabel htmlFor="sw-surgery" className="cursor-pointer text-sm">
                آیا سابقه جراحی دارید؟
              </FieldLabel>
              <Switch
                id="sw-surgery"
                checked={value.hasSurgeryHistory}
                disabled={disabled}
                onCheckedChange={(checked) =>
                  onChange({
                    ...value,
                    hasSurgeryHistory: checked,
                    surgeryCount: checked ? value.surgeryCount : "",
                  })
                }
              />
            </div>
            {value.hasSurgeryHistory && (
              <div className="mt-3">
                <Textarea
                  rows={2}
                  disabled={disabled}
                  value={value.surgeryCount}
                  onChange={(e) =>
                    onChange({ ...value, surgeryCount: e.target.value })
                  }
                  placeholder="تعداد و نوع جراحی‌های قبلی را بنویسید..."
                />
              </div>
            )}
          </div>

          {/* حساسیت و آلرژی */}
          <div className="rounded-xl border border-border/70 p-3.5">
            <div className="flex items-center justify-between gap-3">
              <FieldLabel htmlFor="sw-allergies" className="cursor-pointer text-sm">
                آیا حساسیت دارویی، غذایی یا پوستی دارید؟
              </FieldLabel>
              <Switch
                id="sw-allergies"
                checked={value.hasAllergies}
                disabled={disabled}
                onCheckedChange={(checked) =>
                  onChange({
                    ...value,
                    hasAllergies: checked,
                    allergies: checked ? value.allergies : "",
                  })
                }
              />
            </div>
            {value.hasAllergies && (
              <div className="mt-3">
                <Textarea
                  rows={2}
                  disabled={disabled}
                  value={value.allergies}
                  onChange={(e) =>
                    onChange({ ...value, allergies: e.target.value })
                  }
                  placeholder="مثال: استامینوفن، لیدوکائین، پنی‌سیلین..."
                />
              </div>
            )}
          </div>

          {/* مصرف دارو */}
          <div className="rounded-xl border border-border/70 p-3.5">
            <div className="flex items-center justify-between gap-3">
              <FieldLabel htmlFor="sw-medications" className="cursor-pointer text-sm">
                آیا در حال حاضر دارویی مصرف می‌کنید؟
              </FieldLabel>
              <Switch
                id="sw-medications"
                checked={value.hasMedications}
                disabled={disabled}
                onCheckedChange={(checked) =>
                  onChange({
                    ...value,
                    hasMedications: checked,
                    medications: checked ? value.medications : "",
                  })
                }
              />
            </div>
            {value.hasMedications && (
              <div className="mt-3">
                <Textarea
                  rows={2}
                  disabled={disabled}
                  value={value.medications}
                  onChange={(e) =>
                    onChange({ ...value, medications: e.target.value })
                  }
                  placeholder="نام داروهای مصرفی (مثال: راکوتان، آسپرین...)"
                />
              </div>
            )}
          </div>

          {/* سابقه خدمات زیبایی */}
          <div className="rounded-xl border border-border/70 p-3.5">
            <div className="flex items-center justify-between gap-3">
              <FieldLabel htmlFor="sw-cosmetic" className="cursor-pointer text-sm">
                آیا سابقه دریافت خدمات زیبایی دارید؟
              </FieldLabel>
              <Switch
                id="sw-cosmetic"
                checked={value.hasCosmeticHistory}
                disabled={disabled}
                onCheckedChange={(checked) =>
                  onChange({
                    ...value,
                    hasCosmeticHistory: checked,
                    cosmeticHistory: checked ? value.cosmeticHistory : "",
                  })
                }
              />
            </div>
            {value.hasCosmeticHistory && (
              <div className="mt-3">
                <Textarea
                  rows={2}
                  disabled={disabled}
                  value={value.cosmeticHistory}
                  onChange={(e) =>
                    onChange({ ...value, cosmeticHistory: e.target.value })
                  }
                  placeholder="مثال: تزریق ژل، بوتاکس، لیزر..."
                />
              </div>
            )}
          </div>
        </FieldGroup>

        {/* قد، وزن و توضیحات تکمیلی */}
        <FieldGroup className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="med-height">قد (سانتی‌متر)</FieldLabel>
            <Input
              id="med-height"
              dir="ltr"
              inputMode="numeric"
              disabled={disabled}
              value={toPersianDigits(value.heightCm)}
              onChange={(e) =>
                onChange({
                  ...value,
                  heightCm: normalizePersianDigits(e.target.value).replace(/\D/g, "").slice(0, 3),
                })
              }
              placeholder="۱۶۵"
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="med-weight">وزن (کیلوگرم)</FieldLabel>
            <Input
              id="med-weight"
              dir="ltr"
              inputMode="numeric"
              disabled={disabled}
              value={toPersianDigits(value.weightKg)}
              onChange={(e) =>
                onChange({
                  ...value,
                  weightKg: normalizePersianDigits(e.target.value).replace(/\D/g, "").slice(0, 3),
                })
              }
              placeholder="۶۵"
            />
          </Field>

          <Field className="sm:col-span-2">
            <FieldLabel htmlFor="med-notes">توضیحات تکمیلی (اختیاری)</FieldLabel>
            <Textarea
              id="med-notes"
              rows={2}
              disabled={disabled}
              value={value.notes}
              onChange={(e) => onChange({ ...value, notes: e.target.value })}
              placeholder="هر نکته پزشکی دیگری که لازم است پزشک بداند..."
            />
          </Field>
        </FieldGroup>
      </CardContent>
    </Card>
  );
}
