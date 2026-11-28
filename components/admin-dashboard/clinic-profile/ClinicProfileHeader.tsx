// components/admin-dashboard/clinic-profile/ClinicProfileHeader.tsx
"use client";

import { Building2, User, Phone, MapPin, ExternalLink, Save } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

interface ClinicProfileHeaderProps {
  clinicName: string;
  managerName: string;
  registerPhone: string;
  province: string;
  city: string;
  smsBalance: number;
  isPending: boolean;
  onSave: () => void;
}

export function ClinicProfileHeader({
  clinicName,
  managerName,
  registerPhone,
  province,
  city,
  smsBalance,
  isPending,
  onSave,
}: ClinicProfileHeaderProps) {
  return (
    <Card className="border-border/60 shadow-xs bg-card/60 backdrop-blur-sm">
      <CardContent className="p-4 sm:p-6 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Avatar className="h-16 w-16 rounded-2xl border-2 border-primary/20 shadow-xs">
            <AvatarImage src="/placeholder-clinic.png" alt={clinicName} />
            <AvatarFallback className="rounded-2xl text-lg font-bold bg-primary/10 text-primary">
              {clinicName.charAt(0) || <Building2 className="h-6 w-6" />}
            </AvatarFallback>
          </Avatar>
          <div className="space-y-1 text-right">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold tracking-tight">{clinicName}</h2>
              <Badge
                variant="outline"
                className="bg-emerald-500/10 text-emerald-600 border-0 text-xs"
              >
                شارژ پیامک: {smsBalance.toLocaleString("fa-IR")} عدد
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
                {province}، {city}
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
            onClick={onSave}
            className="gap-1.5 text-xs"
          >
            <Save className="h-3.5 w-3.5" />
            {isPending ? "در حال ذخیره..." : "ذخیره تغییرات"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
