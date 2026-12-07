// components/admin-dashboard/CreateClinicDialog.tsx
"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Building2, Plus, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MobileNumberInput } from "@/components/ui/mobile-number-input";
import {
  CitySelector,
  type CitySelectorValue,
} from "@/components/ui/city-selector";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogDesktopOnly,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogPanel,
  ResponsiveDialogTitle,
  ResponsiveDialogTrigger,
} from "@/components/ui/responsive-dialog";
import { toastManager } from "@/components/ui/toast";
import { createClinicByAdminAction } from "@/app/admin-dashboard/(dashboard)/clinics/actions";
import type { PlanOption } from "@/app/admin-dashboard/(dashboard)/clinics/queries";

interface CreateClinicDialogProps {
  plans: PlanOption[];
}

const EMPTY_LOCATION: CitySelectorValue = { province: null, city: null };

export function CreateClinicDialog({ plans }: CreateClinicDialogProps) {
  const router = useRouter();

  const [open, setOpen] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const [name, setName] = React.useState("");
  const [subdomain, setSubdomain] = React.useState("");
  const [ownerName, setOwnerName] = React.useState("");
  const [ownerPhone, setOwnerPhone] = React.useState("");
  const [planId, setPlanId] = React.useState<string>("NONE");
  const [durationDays, setDurationDays] = React.useState("30");
  const [initialSmsBalance, setInitialSmsBalance] = React.useState("50");
  const [location, setLocation] =
    React.useState<CitySelectorValue>(EMPTY_LOCATION);

  function resetForm() {
    setName("");
    setSubdomain("");
    setOwnerName("");
    setOwnerPhone("");
    setPlanId("NONE");
    setDurationDays("30");
    setInitialSmsBalance("50");
    setLocation(EMPTY_LOCATION);
  }

  function handlePlanChange(nextPlanId: string | null) {
    if (nextPlanId === null) return;
    setPlanId(nextPlanId);
    const plan = plans.find((p) => p.id === nextPlanId);
    if (plan) {
      setDurationDays(String(plan.durationDays));
    }
  }

  function handleSubdomainChange(raw: string) {
    setSubdomain(
      raw
        .toLowerCase()
        .replace(/[^a-z0-9-]/g, "")
        .slice(0, 40)
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);

    try {
      const res = await createClinicByAdminAction({
        name,
        subdomain,
        ownerName,
        ownerPhone,
        province: location.province?.name || undefined,
        city: location.city?.name || undefined,
        planId: planId === "NONE" ? null : planId,
        durationDays: Number(durationDays) || 30,
        initialSmsBalance: Number(initialSmsBalance) || 50,
      });

      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا در ثبت کلینیک",
          description: res.error,
        });
        return;
      }

      toastManager.add({
        type: "success",
        title: "کلینیک جدید ثبت شد",
        description: `شناسه مرکز: ${res.clinicId} — حساب مدیر کلینیک با موفقیت ایجاد شد.`,
      });

      resetForm();
      setOpen(false);
      router.refresh();
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <>
      <Button
        type="button"
        size="sm"
        className="gap-1.5 text-xs h-9 rounded-xl"
        onClick={() => setOpen(true)}
      >
        <Plus className="h-4 w-4" />
        افزودن کلینیک جدید
      </Button>

      <ResponsiveDialog
        open={open}
        onOpenChange={(next) => !isSubmitting && setOpen(next)}
        drawerPosition="bottom"
      >
        <ResponsiveDialogTrigger
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
        />

        <ResponsiveDialogContent className="sm:max-w-xl" dir="rtl">
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-primary" />
              افزودن کلینیک جدید
            </ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              اطلاعات مرکز و حساب مدیر آن را وارد کنید. شناسه مرکز به‌صورت
              خودکار (CLN-xxx) ساخته می‌شود.
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>

          <form onSubmit={handleSubmit} className="contents">
            <ResponsiveDialogPanel className="no-scrollbar max-h-[70vh] overflow-y-auto pt-2">
              <div className="px-5">
                <FieldGroup>
                  <Field>
                    <FieldLabel htmlFor="clinicName">
                      نام مرکز / کلینیک *
                    </FieldLabel>
                    <Input
                      id="clinicName"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="مثلاً: کلینیک تخصصی پوست آراسته"
                    />
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="clinicSubdomain">
                      ساب‌دامین (انگلیسی) *
                    </FieldLabel>
                    <Input
                      id="clinicSubdomain"
                      required
                      dir="ltr"
                      type="text"
                      autoComplete="off"
                      spellCheck={false}
                      value={subdomain}
                      onChange={(e) => handleSubdomainChange(e.target.value)}
                      placeholder="arasteh-clinic"
                      className="font-mono text-sm"
                    />
                    <FieldDescription className="text-[11px]">
                      فقط حروف انگلیسی کوچک، عدد و خط تیره مجاز است و باید یکتا
                      باشد.
                    </FieldDescription>
                  </Field>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field>
                      <FieldLabel htmlFor="ownerName">
                        نام مدیر کلینیک *
                      </FieldLabel>
                      <Input
                        id="ownerName"
                        required
                        value={ownerName}
                        onChange={(e) => setOwnerName(e.target.value)}
                        placeholder="مثلاً: دکتر سارا احمدی"
                      />
                    </Field>

                    <Field>
                      <FieldLabel htmlFor="ownerPhone">موبایل مدیر *</FieldLabel>
                      <MobileNumberInput
                        id="ownerPhone"
                        value={ownerPhone}
                        onValueChange={setOwnerPhone}
                      />
                    </Field>
                  </div>

                  <Field>
                    <FieldLabel>استان و شهر</FieldLabel>
                    <CitySelector
                      value={location}
                      onValueChange={setLocation}
                    />
                    <FieldDescription className="text-[11px]">
                      برای گزارش‌های منطقه‌ای و نمایش در لیست مراکز استفاده
                      می‌شود.
                    </FieldDescription>
                  </Field>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <Field>
                      <FieldLabel htmlFor="clinicPlan">پلن فعال</FieldLabel>
                      <Select
                        value={planId}
                        onValueChange={handlePlanChange}
                      >
                        <SelectTrigger
                          id="clinicPlan"
                          className="bg-background"
                        >
                          <SelectValue>
                            {planId === "NONE"
                              ? "بدون پلن"
                              : plans.find((p) => p.id === planId)?.name ||
                                "بدون پلن"}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="NONE">بدون پلن</SelectItem>
                          {plans.map((plan) => (
                            <SelectItem key={plan.id} value={plan.id}>
                              {plan.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>

                    <Field>
                      <FieldLabel htmlFor="clinicDuration">
                        مدت اشتراک (روز)
                      </FieldLabel>
                      <Input
                        id="clinicDuration"
                        type="number"
                        min={1}
                        dir="ltr"
                        value={durationDays}
                        onChange={(e) => setDurationDays(e.target.value)}
                      />
                    </Field>

                    <Field>
                      <FieldLabel htmlFor="clinicSmsBalance">
                        موجودی اولیه پیامک
                      </FieldLabel>
                      <Input
                        id="clinicSmsBalance"
                        type="number"
                        min={0}
                        dir="ltr"
                        value={initialSmsBalance}
                        onChange={(e) =>
                          setInitialSmsBalance(e.target.value)
                        }
                      />
                    </Field>
                  </div>
                </FieldGroup>
              </div>
            </ResponsiveDialogPanel>

            <ResponsiveDialogFooter className="gap-2">
              <ResponsiveDialogDesktopOnly>
                <Button
                  type="button"
                  variant="outline"
                  disabled={isSubmitting}
                  onClick={() => setOpen(false)}
                >
                  انصراف
                </Button>
              </ResponsiveDialogDesktopOnly>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="gap-1.5"
              >
                {isSubmitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                {isSubmitting ? "در حال ثبت..." : "ثبت کلینیک"}
              </Button>
            </ResponsiveDialogFooter>
          </form>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </>
  );
}
