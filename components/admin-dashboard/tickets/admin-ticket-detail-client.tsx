"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { TicketPriority, TicketStatus } from "@prisma/client";
import {
  ArrowRight,
  Building2,
  ExternalLink,
  Headset,
  Phone,
  Send,
  UserCheck,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toastManager } from "@/components/ui/toast";
import {
  getDepartmentLabel,
  getStatusFilterLabel,
  TICKET_PRIORITY_META,
  TICKET_STATUS_META,
} from "@/lib/tickets/constants";
import {
  replyAdminTicketAction,
  updateAdminTicketStatusAction,
} from "@/app/admin-dashboard/(dashboard)/tickets/actions";

export interface AdminTicketDetailData {
  id: string;
  subject: string;
  department: string;
  priority: TicketPriority;
  status: TicketStatus;
  creatorName: string;
  creatorJobTitle: string | null;
  creatorPhone: string | null;
  createdAt: string;
  updatedAt: string;
  clinic: {
    id: string;
    name: string;
    subdomain: string;
    smsBalance: number;
    planName: string;
    planExpiresAt: string | null;
  };
  messages: {
    id: string;
    body: string;
    isFromAdmin: boolean;
    senderName: string;
    createdAt: string;
  }[];
}

function formatPersianDateTime(iso: string) {
  try {
    return new Intl.DateTimeFormat("fa-IR", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function AdminTicketDetailClient({
  ticket,
}: {
  ticket: AdminTicketDetailData;
}) {
  const router = useRouter();
  const [replyBody, setReplyBody] = React.useState("");
  const [markClosed, setMarkClosed] = React.useState(false);
  const [sending, setSending] = React.useState(false);
  const [updatingStatus, setUpdatingStatus] = React.useState(false);

  const statusMeta = TICKET_STATUS_META[ticket.status];
  const priorityMeta = TICKET_PRIORITY_META[ticket.priority];

  async function handleStatusChange(nextVal: string | null) {
    if (!nextVal || nextVal === ticket.status || updatingStatus) return;

    setUpdatingStatus(true);
    try {
      const res = await updateAdminTicketStatusAction({
        ticketId: ticket.id,
        status: nextVal as TicketStatus,
      });

      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا",
          description: res.error || "تغییر وضعیت انجام نشد.",
        });
        return;
      }

      toastManager.add({
        type: "success",
        title: "وضعیت تیکت بروزرسانی شد",
      });
      router.refresh();
    } finally {
      setUpdatingStatus(false);
    }
  }

  async function handleReplySubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!replyBody.trim() || sending) return;

    setSending(true);
    try {
      const res = await replyAdminTicketAction({
        ticketId: ticket.id,
        body: replyBody,
        markClosed,
      });

      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا در ارسال پاسخ",
          description: res.error || "لطفاً مجدداً تلاش کنید.",
        });
        return;
      }

      toastManager.add({
        type: "success",
        title: "پاسخ پشتیبانی ارسال شد",
        description: markClosed
          ? "پاسخ ثبت شد و تیکت در وضعیت بسته شده قرار گرفت."
          : "پاسخ ثبت شد و وضعیت تیکت به پاسخ داده شده تغییر کرد.",
      });

      setReplyBody("");
      setMarkClosed(false);
      router.refresh();
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-6" dir="rtl">
      <div className="flex items-center justify-between">
        <Button
          variant="outline"
          size="sm"
          nativeButton={false}
          className="h-9"
          render={<Link href="/admin-dashboard/tickets" />}
        >
          <ArrowRight className="me-1.5 size-4" />
          بازگشت به لیست تیکت‌ها
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Main Thread Column */}
        <div className="space-y-5 lg:col-span-2">
          <Card>
            <CardHeader className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-lg md:text-xl">
                  {ticket.subject}
                </CardTitle>
                <div className="ms-auto flex flex-wrap items-center gap-2">
                  <span className="rounded bg-muted px-2 py-0.5 font-mono text-xs tabular-nums text-muted-foreground">
                    #{ticket.id.slice(0, 8)}
                  </span>
                  <Badge variant="outline" className={statusMeta.badgeClass}>
                    {statusMeta.label}
                  </Badge>
                  <Badge variant="outline" className={priorityMeta.badgeClass}>
                    اولویت: {priorityMeta.label}
                  </Badge>
                  <Badge variant="secondary">
                    {getDepartmentLabel(ticket.department)}
                  </Badge>
                </div>
              </div>
              <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs tabular-nums text-muted-foreground">
                <span>ایجاد: {formatPersianDateTime(ticket.createdAt)}</span>
                <span>بروزرسانی: {formatPersianDateTime(ticket.updatedAt)}</span>
              </div>
            </CardHeader>
          </Card>

          {/* Messages */}
          <div className="space-y-4">
            {ticket.messages.map((msg) => {
              const isAdmin = msg.isFromAdmin;

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    isAdmin ? "items-end" : "items-start"
                  }`}
                >
                  <div
                    className={`w-full rounded-2xl border p-4 shadow-xs ${
                      isAdmin
                        ? "border-primary/30 bg-primary/5"
                        : "border-border bg-card"
                    }`}
                  >
                    <div className="mb-2 flex items-center justify-between gap-2 border-b pb-2 text-xs">
                      <div className="flex items-center gap-2 font-semibold">
                        {isAdmin ? (
                          <>
                            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                              <Headset className="size-3.5" />
                            </span>
                            <span className="text-primary">{msg.senderName}</span>
                            <Badge variant="default" className="text-[10px]">
                              پاسخ ادمین
                            </Badge>
                          </>
                        ) : (
                          <>
                            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
                              <UserCheck className="size-3.5" />
                            </span>
                            <span>{msg.senderName}</span>
                          </>
                        )}
                      </div>
                      <span className="tabular-nums text-muted-foreground">
                        {formatPersianDateTime(msg.createdAt)}
                      </span>
                    </div>

                    <div className="whitespace-pre-wrap text-sm leading-7">
                      {msg.body}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Admin Reply Form */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">ثبت پاسخ کارشناس پشتیبانی</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleReplySubmit} className="space-y-4">
                <FieldGroup>
                  <Field>
                    <FieldLabel htmlFor="admin-reply-body">متن پاسخ</FieldLabel>
                    <Textarea
                      id="admin-reply-body"
                      rows={5}
                      value={replyBody}
                      onChange={(e) => setReplyBody(e.target.value)}
                      placeholder="پاسخ خود را برای کلینیک بنویسید..."
                      required
                    />
                  </Field>
                </FieldGroup>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <label className="flex cursor-pointer items-center gap-2 text-sm">
                    <Checkbox
                      checked={markClosed}
                      onCheckedChange={(checked) => setMarkClosed(Boolean(checked))}
                    />
                    <span>پس از ارسال پاسخ، تیکت بسته شود</span>
                  </label>

                  <Button type="submit" disabled={sending || !replyBody.trim()} className="h-10">
                    <Send className="me-1.5 size-4" />
                    {sending ? "در حال ارسال..." : "ارسال پاسخ"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>

        {/* Side Clinic & Ticket Info Card */}
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Building2 className="size-4 shrink-0 text-primary" />
                اطلاعات کلینیک
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">نام مرکز:</span>
                <span className="font-semibold">{ticket.clinic.name}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">ساب‌دامین:</span>
                <span className="font-mono text-xs">{ticket.clinic.subdomain}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">پلن فعال:</span>
                <Badge variant="secondary">{ticket.clinic.planName}</Badge>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">موجودی پیامک:</span>
                <span className="font-medium tabular-nums">
                  {ticket.clinic.smsBalance.toLocaleString("fa-IR")} پیامک
                </span>
              </div>

              <div className="border-t pt-3">
                <p className="text-xs text-muted-foreground">ثبت‌کننده تیکت:</p>
                <p className="mt-1 font-medium">
                  {ticket.creatorName}
                  {ticket.creatorJobTitle ? ` (${ticket.creatorJobTitle})` : ""}
                </p>
                {ticket.creatorPhone && (
                  <p className="mt-1 flex items-center gap-1.5 font-mono text-xs tabular-nums text-muted-foreground">
                    <Phone className="size-3.5 shrink-0" />
                    <span dir="ltr">{ticket.creatorPhone}</span>
                  </p>
                )}
              </div>

              <Button
                variant="outline"
                size="sm"
                nativeButton={false}
                className="h-9 w-full"
                render={<Link href={`/admin-dashboard/clinics/${ticket.clinic.id}`} />}
              >
                <ExternalLink className="me-1.5 size-4" />
                مشاهده پروفایل کلینیک
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">تغییر وضعیت تیکت</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <span className="sr-only">انتخاب وضعیت جدید تیکت</span>
              <Select
                value={ticket.status}
                onValueChange={handleStatusChange}
                disabled={updatingStatus}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>{getStatusFilterLabel(ticket.status)}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="OPEN">باز (جدید)</SelectItem>
                  <SelectItem value="PENDING_ADMIN">در انتظار پاسخ پشتیبانی</SelectItem>
                  <SelectItem value="ANSWERED">پاسخ داده شده</SelectItem>
                  <SelectItem value="CLOSED">بسته شده</SelectItem>
                </SelectContent>
              </Select>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
