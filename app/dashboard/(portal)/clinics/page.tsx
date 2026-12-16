import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Building2, MapPin, Stethoscope, Wallet } from "lucide-react";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClientUser } from "@/lib/auth/client-session";
import { Card, CardContent } from "@/components/ui/card";
import { TomanIcon } from "@/components/ui/toman-icon";
import { toPersianDigits } from "@/lib/localization/persian-date";

export const dynamic = "force-dynamic";

export default async function ClientClinicsListPage() {
  const user = await getCurrentClientUser();
  if (!user) {
    redirect("/dashboard/login");
  }

  const clientRecords = await prisma.client.findMany({
    where: { userId: user.id },
    select: {
      id: true,
      clinicId: true,
      walletBalance: true,
      clinic: {
        select: {
          id: true,
          name: true,
          province: true,
          city: true,
          address: true,
        },
      },
      providedServices: {
        select: { finalPrice: true },
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
          کلینیک‌های من
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          لیست کلینیک‌ها و مطب‌هایی که در آن‌ها پرونده یا سابقه خدمات دارید
        </p>
      </div>

      {clientRecords.length === 0 ? (
        <Card className="border-dashed border-border shadow-none">
          <CardContent className="flex flex-col items-center justify-center gap-3 py-14 text-center">
            <div className="flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
              <Building2 className="size-6" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold">
                هنوز پرونده‌ای در کلینیک‌ها ثبت نشده است
              </p>
              <p className="text-xs text-muted-foreground">
                پس از اولین مراجعه یا ثبت نوبت با شماره موبایل شما، کلینیک مربوطه در اینجا نمایش داده می‌شود.
              </p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {clientRecords.map((item) => {
            const totalSpent = item.providedServices.reduce(
              (sum, s) => sum + (s.finalPrice || 0),
              0
            );
            const locationText = [item.clinic.province, item.clinic.city]
              .filter(Boolean)
              .join("، ");

            return (
              <Link
                key={item.id}
                href={`/dashboard/clinics/${item.clinicId}`}
                className="group block"
              >
                <Card className="h-full border-border/80 shadow-none transition-colors hover:border-primary/40 hover:bg-card/80">
                  <CardContent className="flex h-full flex-col justify-between gap-4 p-4 sm:p-5">
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                            <Building2 className="size-5" />
                          </div>
                          <div className="min-w-0">
                            <h2 className="truncate text-base font-bold group-hover:text-primary">
                              {item.clinic.name}
                            </h2>
                            {locationText && (
                              <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                                <MapPin className="size-3 shrink-0" />
                                <span className="truncate">{locationText}</span>
                              </p>
                            )}
                          </div>
                        </div>
                        <ArrowLeft className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:-translate-x-0.5 group-hover:text-primary" />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 rounded-xl bg-muted/50 p-3 text-xs">
                      <div>
                        <p className="flex items-center gap-1 text-muted-foreground">
                          <Stethoscope className="size-3.5" />
                          خدمات و هزینه
                        </p>
                        <p className="mt-1 font-semibold tabular-nums">
                          {toPersianDigits(String(item.providedServices.length))} خدمت
                        </p>
                        <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground tabular-nums">
                          {toPersianDigits(totalSpent.toLocaleString("en-US"))}
                          <TomanIcon className="size-3" />
                        </p>
                      </div>

                      <div className="border-s border-border/70 ps-2.5">
                        <p className="flex items-center gap-1 text-muted-foreground">
                          <Wallet className="size-3.5" />
                          کیف پول کلینیک
                        </p>
                        <p className="mt-1 flex items-center gap-1 font-bold text-primary tabular-nums">
                          {toPersianDigits(
                            item.walletBalance.toLocaleString("en-US")
                          )}
                          <TomanIcon className="size-3.5" />
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
