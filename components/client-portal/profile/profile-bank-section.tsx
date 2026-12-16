"use client";

import { CreditCard } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { CardNumberInput, ShabaInput } from "@/components/ui/bank-input";
import {
  normalizeCardNumber,
  normalizeShaba,
  validateIranianCard,
  validateIranianShaba,
} from "@/lib/localization/iranian-bank";

interface ProfileBankSectionProps {
  cardNumber: string;
  onCardNumberChange: (v: string) => void;
  shaba: string;
  onShabaChange: (v: string) => void;
  disabled?: boolean;
}

export function ProfileBankSection({
  cardNumber,
  onCardNumberChange,
  shaba,
  onShabaChange,
  disabled,
}: ProfileBankSectionProps) {
  const cleanCard = normalizeCardNumber(cardNumber);
  const cardInvalid = cleanCard.length === 16 && !validateIranianCard(cleanCard);

  const cleanShaba = normalizeShaba(shaba);
  const shabaInvalid = cleanShaba.length === 24 && !validateIranianShaba(cleanShaba);

  return (
    <Card className="border-border/80 shadow-none">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base font-semibold">
          <CreditCard className="size-4 text-primary" />
          اطلاعات بانکی جهت بازگشت وجه
        </CardTitle>
        <CardDescription>
          در صورت لغو نوبت یا نیاز به استرداد بیعانه، مبلغ به این کارت یا شبا واریز می‌شود.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <FieldGroup className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="profile-card">شماره کارت بانکی</FieldLabel>
            <CardNumberInput
              id="profile-card"
              value={cardNumber}
              onValueChange={onCardNumberChange}
              aria-invalid={cardInvalid}
              disabled={disabled}
            />
            {cardInvalid && (
              <FieldDescription className="text-destructive">
                شماره کارت واردشده معتبر نیست.
              </FieldDescription>
            )}
          </Field>

          <Field>
            <FieldLabel htmlFor="profile-shaba">شماره شبا (IBAN)</FieldLabel>
            <ShabaInput
              id="profile-shaba"
              value={shaba}
              onValueChange={onShabaChange}
              aria-invalid={shabaInvalid}
              disabled={disabled}
            />
            {shabaInvalid && (
              <FieldDescription className="text-destructive">
                شماره شبای واردشده معتبر نیست.
              </FieldDescription>
            )}
          </Field>
        </FieldGroup>
      </CardContent>
    </Card>
  );
}
