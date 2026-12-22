import { redirect } from "next/navigation";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClinicContext } from "@/lib/auth/session";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatJalali } from "@/lib/localization/jalali";

export const dynamic = "force-dynamic";

export default async function ClinicWebPushReportsPage() {
  const ctx = await getCurrentClinicContext();
  if (!ctx) redirect("/clinic-dashboard/login");

  const logs = await prisma.clientNotification.findMany({
    where: { clinicId: ctx.clinicId },
    include: {
      client: { select: { fullName: true, user: { select: { phone: true } } } },
    },
    orderBy: { createdAt: "desc" },
    take: 300,
  });

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5" dir="rtl">
      <div>
        <h1 className="text-xl font-bold tracking-tight">
          گزارش ارسال وب‌پوش و اعلان‌ها
        </h1>
        <p className="mt-1 text-xs text-muted-foreground">
          تاریخچه اعلان‌های ارسال‌شده به مراجعین این کلینیک
        </p>
      </div>

      <Card className="border-border/60 shadow-xs">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-right">عنوان</TableHead>
                <TableHead className="text-right">پیام</TableHead>
                <TableHead className="text-right">مراجع</TableHead>
                <TableHead className="text-right">تاریخ</TableHead>
                <TableHead className="text-right">وضعیت</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logs.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className="py-10 text-center text-xs text-muted-foreground"
                  >
                    گزارشی ثبت نشده است.
                  </TableCell>
                </TableRow>
              ) : (
                logs.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium">{row.title}</TableCell>
                    <TableCell className="max-w-xs truncate text-xs">
                      {row.body}
                    </TableCell>
                    <TableCell className="text-xs">
                      {row.client?.fullName || row.client?.user?.phone || "—"}
                    </TableCell>
                    <TableCell className="text-xs">
                      {formatJalali(row.createdAt)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={row.isRead ? "secondary" : "default"}>
                        {row.isRead ? "خوانده شده" : "ارسال شده"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
