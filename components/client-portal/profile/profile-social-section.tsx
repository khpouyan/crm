"use client";

import { MessageCircle } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

export interface SocialProfilesState {
  telegram: string;
  whatsapp: string;
  instagram: string;
  bale: string;
  eitaa: string;
}

interface ProfileSocialSectionProps {
  value: SocialProfilesState;
  onChange: (next: SocialProfilesState) => void;
  disabled?: boolean;
}

export function ProfileSocialSection({
  value,
  onChange,
  disabled,
}: ProfileSocialSectionProps) {
  const update = (key: keyof SocialProfilesState, val: string) => {
    onChange({ ...value, [key]: val });
  };

  return (
    <Card className="border-border/80 shadow-none">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base font-semibold">
          <MessageCircle className="size-4 text-primary" />
          شبکه‌های اجتماعی و پیام‌رسان‌ها
        </CardTitle>
        <CardDescription>
          برای دریافت یادآوری‌ها و ارتباط هوشمند با دستیار کلینیک در پیام‌رسان‌ها.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <FieldGroup className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="social-instagram">اینستاگرام</FieldLabel>
            <Input
              id="social-instagram"
              dir="ltr"
              value={value.instagram}
              onChange={(e) => update("instagram", e.target.value)}
              placeholder="username"
              disabled={disabled}
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="social-telegram">تلگرام</FieldLabel>
            <Input
              id="social-telegram"
              dir="ltr"
              value={value.telegram}
              onChange={(e) => update("telegram", e.target.value)}
              placeholder="@username"
              disabled={disabled}
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="social-whatsapp">واتساپ</FieldLabel>
            <Input
              id="social-whatsapp"
              dir="ltr"
              value={value.whatsapp}
              onChange={(e) => update("whatsapp", e.target.value)}
              placeholder="09121234567"
              disabled={disabled}
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="social-bale">بله (Bale)</FieldLabel>
            <Input
              id="social-bale"
              dir="ltr"
              value={value.bale}
              onChange={(e) => update("bale", e.target.value)}
              placeholder="@username"
              disabled={disabled}
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="social-eitaa">ایتا (Eitaa)</FieldLabel>
            <Input
              id="social-eitaa"
              dir="ltr"
              value={value.eitaa}
              onChange={(e) => update("eitaa", e.target.value)}
              placeholder="@username"
              disabled={disabled}
            />
          </Field>
        </FieldGroup>
      </CardContent>
    </Card>
  );
}
