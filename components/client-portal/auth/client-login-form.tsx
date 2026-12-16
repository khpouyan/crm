"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, KeyRound, ShieldCheck, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { MobileNumberInput } from "@/components/ui/mobile-number-input";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { toastManager } from "@/components/ui/toast";
import {
  isValidIranPhone,
  normalizeIranPhone,
} from "@/lib/localization/iranian-mobile";
import { normalizePersianDigits } from "@/lib/core/normalize-persian-digits";
import { toPersianDigits } from "@/lib/localization/persian-date";
import {
  requestClientOtpAction,
  verifyClientOtpAction,
} from "@/app/dashboard/(auth)/login/actions";

export function ClientLoginForm() {
  const router = useRouter();
  const [step, setStep] = useState<"PHONE" | "OTP">("PHONE");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [sandboxCode, setSandboxCode] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleRequestOtp = (e?: React.FormEvent) => {
    e?.preventDefault();
    const normalized = normalizeIranPhone(phone);
    if (!isValidIranPhone(normalized)) {
      toastManager.add({
        type: "error",
        title: "شماره موبایل نامعتبر است",
        description: "لطفاً شماره موبایل ۱۱ رقمی خود را با ۰۹ وارد کنید.",
      });
      return;
    }

    startTransition(async () => {
      const res = await requestClientOtpAction(normalized);
      if (!res.success) {
        if (res.cooldownSeconds) setCooldown(res.cooldownSeconds);
        toastManager.add({
          type: "error",
          title: "خطا در ارسال کد تایید",
          description: res.error,
        });
        return;
      }

      setSandboxCode(res.sandboxCode ?? null);
      setCooldown(res.cooldownSeconds ?? 60);
      setStep("OTP");
      toastManager.add({
        type: "success",
        title: "کد تایید ارسال شد",
        description: res.sandboxCode
          ? `حالت تست فعال است. کد تایید شما: ${toPersianDigits(res.sandboxCode)}`
          : `کد ۵ رقمی به شماره ${toPersianDigits(normalized)} پیامک شد.`,
      });
    });
  };

  const handleVerifyOtp = (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleanCode = normalizePersianDigits(code).replace(/\D/g, "");
    if (cleanCode.length !== 5) {
      toastManager.add({
        type: "error",
        title: "کد تایید ناقص است",
        description: "لطفاً هر ۵ رقم کد تایید را وارد کنید.",
      });
      return;
    }

    startTransition(async () => {
      const res = await verifyClientOtpAction({ phone, code: cleanCode });
      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "ورود ناموفق",
          description: res.error,
        });
        return;
      }

      toastManager.add({
        type: "success",
        title: "خوش آمدید",
        description: "ورود به پرتال مراجعین با موفقیت انجام شد.",
      });
      router.push("/dashboard");
      router.refresh();
    });
  };

  return (
    <Card className="w-full max-w-md border-border/80 shadow-sm">
      <CardHeader className="space-y-2 text-center">
        <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          {step === "PHONE" ? (
            <Smartphone className="size-6" />
          ) : (
            <KeyRound className="size-6" />
          )}
        </div>
        <CardTitle className="text-xl font-bold">
          {step === "PHONE" ? "ورود به پرتال مراجعین" : "تایید شماره موبایل"}
        </CardTitle>
        <CardDescription>
          {step === "PHONE"
            ? "برای مشاهده نوبت‌ها، خدمات و کیف پول کلینیک‌ها شماره موبایل خود را وارد کنید."
            : `کد ۵ رقمی ارسال‌شده به ${toPersianDigits(
                normalizeIranPhone(phone)
              )} را وارد کنید.`}
        </CardDescription>
      </CardHeader>

      <CardContent>
        {step === "PHONE" ? (
          <form onSubmit={handleRequestOtp}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="client-phone">شماره موبایل</FieldLabel>
                <MobileNumberInput
                  id="client-phone"
                  value={phone}
                  onValueChange={setPhone}
                  disabled={isPending}
                />
                <FieldDescription>
                  کد تایید یک‌بارمصرف به این شماره پیامک می‌شود.
                </FieldDescription>
              </Field>

              <Button
                type="submit"
                className="w-full"
                size="lg"
                disabled={isPending}
              >
                {isPending ? "در حال ارسال کد..." : "دریافت کد تایید"}
              </Button>
            </FieldGroup>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-5">
            {sandboxCode && (
              <div className="flex items-center justify-between rounded-lg border border-primary/25 bg-primary/5 px-3 py-2 text-xs text-primary">
                <span className="flex items-center gap-1.5 font-medium">
                  <ShieldCheck className="size-4 shrink-0" />
                  کد تست (Sandbox):
                </span>
                <button
                  type="button"
                  onClick={() => setCode(sandboxCode)}
                  className="font-mono text-sm font-bold tracking-widest underline underline-offset-4"
                >
                  {toPersianDigits(sandboxCode)}
                </button>
              </div>
            )}

            <FieldGroup>
              <Field className="items-center">
                <FieldLabel>کد تایید ۵ رقمی</FieldLabel>
                <div dir="ltr" className="flex justify-center py-1">
                  <InputOTP
                    maxLength={5}
                    value={code}
                    onChange={(val) =>
                      setCode(normalizePersianDigits(val).replace(/\D/g, ""))
                    }
                    disabled={isPending}
                  >
                    <InputOTPGroup>
                      <InputOTPSlot index={0} />
                      <InputOTPSlot index={1} />
                      <InputOTPSlot index={2} />
                      <InputOTPSlot index={3} />
                      <InputOTPSlot index={4} />
                    </InputOTPGroup>
                  </InputOTP>
                </div>
              </Field>

              <Button
                type="submit"
                className="w-full"
                size="lg"
                disabled={isPending || code.length !== 5}
              >
                {isPending ? "در حال بررسی..." : "ورود به پنل"}
              </Button>
            </FieldGroup>

            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <button
                type="button"
                onClick={() => {
                  setStep("PHONE");
                  setCode("");
                  setSandboxCode(null);
                }}
                className="inline-flex items-center gap-1 hover:text-foreground"
              >
                <ArrowRight className="size-3.5" />
                تغییر شماره موبایل
              </button>

              <button
                type="button"
                disabled={cooldown > 0 || isPending}
                onClick={() => handleRequestOtp()}
                className="font-medium text-primary disabled:text-muted-foreground"
              >
                {cooldown > 0
                  ? `ارسال مجدد (${toPersianDigits(String(cooldown))} ثانیه)`
                  : "ارسال مجدد کد"}
              </button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
