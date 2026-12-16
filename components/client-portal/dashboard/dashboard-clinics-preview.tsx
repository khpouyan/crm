import Link from "next/link";
import { ArrowLeft, Building2, Wallet } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TomanIcon } from "@/components/ui/toman-icon";
import { toPersianDigits } from "@/lib/localization/persian-date";

interface ClinicPreviewItem {
  clinicId: string;
  clinicName: string;
  city?: string | null;
  walletBalance: number;
  servicesCount: number;
}

export function DashboardClinicsPreview({
  clinics,
}: {
  clinics: ClinicPreviewItem[];
}) {
  return (
    <Card className="border-border/80 shadow-none">
      <CardHeader className="flex flex-row items-center justify-between pb-3">
        <CardTitle className="flex items-center gap-2 text-base font-semibold">
          <Building2 className="size-4 text-primary" />
          کلینیک‌های من
        </CardTitle>
        <Link
          href="/dashboard/clinics"
          className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          مشاهده همه
          <ArrowLeft className="size-3.5" />
        </Link>
      </CardHeader>

      <CardContent>
        {clinics.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border py-8 text-center">
            <Building2 className="size-8 text-muted-foreground/60" />
            <p className="text-sm text-muted-foreground">
              هنوز پرونده‌ای در کلینیک‌ها برای شماره شما ثبت نشده است.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {clinics.slice(0, 4).map((item) => (
              <Link
                key={item.clinicId}
                href={`/dashboard/clinics/${item.clinicId}`}
                className="flex items-center justify-between rounded-xl border border-border/70 p-3 transition-colors hover:bg-muted/50"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">
                    {item.clinicName}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {item.city ? `${item.city} • ` : ""}
                    {toPersianDigits(String(item.servicesCount))} خدمت ثبت‌شده
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-primary">
                  <Wallet className="size-3.5" />
                  <span className="tabular-nums">
                    {toPersianDigits(item.walletBalance.toLocaleString("en-US"))}
                  </span>
                  <TomanIcon className="size-3.5" />
                </div>
              </Link>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
