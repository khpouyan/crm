// components/clinic-dashboard/sms/SmsReportsClient.tsx
"use client";

import * as React from "react";
import { Filter } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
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

export interface ClinicSmsReportRow {
  id: string;
  title: string;
  messageBody: string;
  partsCount: number;
  mobileNumber: string;
  clientName: string;
  status: string;
  sentAt: string;
}

export function SmsReportsClient({ logs }: { logs: ClinicSmsReportRow[] }) {
  const [titleFilter, setTitleFilter] = React.useState("");
  const [phoneFilter, setPhoneFilter] = React.useState("");
  const [clientFilter, setClientFilter] = React.useState("");

  const filtered = logs.filter((row) => {
    if (
      titleFilter.trim() &&
      !row.title.toLowerCase().includes(titleFilter.trim().toLowerCase())
    ) {
      return false;
    }
    if (phoneFilter.trim() && !row.mobileNumber.includes(phoneFilter.trim())) {
      return false;
    }
    if (
      clientFilter.trim() &&
      !row.clientName.toLowerCase().includes(clientFilter.trim().toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  return (
    <div className="space-y-6 max-w-6xl mx-auto w-full" dir="rtl">
      <div>
        <h1 className="text-xl font-bold tracking-tight">گزارش ارسال پیامک‌ها</h1>
        <p className="text-xs text-muted-foreground mt-1">
          لیست پیامک‌های ارسال‌شده کلینیک همراه با وضعیت و تعداد پیام
        </p>
      </div>

      <Card className="border-border/60 shadow-xs">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-bold flex items-center gap-1.5">
            <Filter className="size-4 text-primary" />
            فیلترها
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <Input
            value={titleFilter}
            onChange={(e) => setTitleFilter(e.target.value)}
            placeholder="عنوان پیام"
            className="text-xs"
          />
          <Input
            value={clientFilter}
            onChange={(e) => setClientFilter(e.target.value)}
            placeholder="نام کاربر / مراجع"
            className="text-xs"
          />
          <Input
            value={phoneFilter}
            onChange={(e) => setPhoneFilter(e.target.value)}
            placeholder="شماره موبایل"
            className="text-xs"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setTitleFilter("");
              setPhoneFilter("");
              setClientFilter("");
            }}
            className="h-9 text-xs"
          >
            پاک کردن فیلترها
          </Button>
        </CardContent>
      </Card>

      <div className="overflow-hidden rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="text-right">ردیف</TableHead>
              <TableHead className="text-right">عنوان</TableHead>
              <TableHead className="text-right">پیام</TableHead>
              <TableHead className="text-right">تعداد پیام</TableHead>
              <TableHead className="text-right">تاریخ</TableHead>
              <TableHead className="text-right">ساعت</TableHead>
              <TableHead className="text-right">کاربر</TableHead>
              <TableHead className="text-right">شماره موبایل</TableHead>
              <TableHead className="text-right">وضعیت</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={9}
                  className="py-10 text-center text-xs text-muted-foreground"
                >
                  گزارشی یافت نشد.
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((row, idx) => (
                <TableRow key={row.id}>
                  <TableCell className="tabular-nums">
                    {(idx + 1).toLocaleString("fa-IR")}
                  </TableCell>
                  <TableCell className="font-medium">{row.title}</TableCell>
                  <TableCell className="max-w-xs truncate text-xs">
                    {row.messageBody}
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {row.partsCount.toLocaleString("fa-IR")}
                  </TableCell>
                  <TableCell>{formatJalali(new Date(row.sentAt))}</TableCell>
                  <TableCell>
                    {new Date(row.sentAt).toLocaleTimeString("fa-IR", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </TableCell>
                  <TableCell>{row.clientName}</TableCell>
                  <TableCell dir="ltr" className="font-mono text-xs">
                    {row.mobileNumber}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="text-[10px]">
                      {row.status}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
