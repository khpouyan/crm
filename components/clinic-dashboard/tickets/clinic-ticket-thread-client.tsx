"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { TicketPriority, TicketStatus } from "@prisma/client";
import {
  ArrowRight,
  Headset,
  Lock,
  Send,
  UserCheck,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogDesktopOnly,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogPanel,
  ResponsiveDialogTitle,
} from "@/components/ui/responsive-dialog";
import { Textarea } from "@/components/ui/textarea";
import { toastManager } from "@/components/ui/toast";
import {
  getDepartmentLabel,
  TICKET_PRIORITY_META,
  TICKET_STATUS_META,
} from "@/lib/tickets/constants";
import {
  closeClinicTicketAction,
  replyClinicTicketAction,
} from "@/app/clinic-dashboard/(dashboard)/tickets/actions";

export interface ThreadMessageItem {
  id: string;
  body: string;
  isFromAdmin: boolean;
  senderName: string;
  isCurrentUser: boolean;
  createdAt: string;
}

export interface ClinicTicketThreadData {
  id: string;
  subject: string;
  department: string;
  priority: TicketPriority;
  status: TicketStatus;
  creatorName: string;
  createdAt: string;
  updatedAt: string;
  messages: ThreadMessageItem[];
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

export function ClinicTicketThreadClient({
  ticket,
}: {
  ticket: ClinicTicketThreadData;
}) {
  const router = useRouter();
  const [replyBody, setReplyBody] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const [closeDialogOpen, setCloseDialogOpen] = React.useState(false);
  const [closing, setClosing] = React.useState(false);

  const statusMeta = TICKET_STATUS_META[ticket.status];
  const priorityMeta = TICKET_PRIORITY_META[ticket.priority];

  async function handleSendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!replyBody.trim() || sending) return;

    setSending(true);
    try {
      const res = await replyClinicTicketAction({
        ticketId: ticket.id,
        body: replyBody,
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
        title: "پاسخ شما ثبت شد",
        description: "پیام شما برای تیم پشتیبانی ارسال گردید.",
      });
      setReplyBody("");
      router.refresh();
    } finally {
      setSending(false);
    }
  }

  async function handleCloseTicket() {
    if (closing) return;
    setClosing(true);
    try {
      const res = await closeClinicTicketAction(ticket.id);
      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا",
          description: res.error || "بستن تیکت انجام نشد.",
        });
        return;
      }

      toastManager.add({
        type: "success",
        title: "تیکت بسته شد",
        description: "وضعیت این تیکت به بسته شده تغییر یافت.",
      });
      setCloseDialogOpen(false);
      router.refresh();
    } finally {
      setClosing(false);
    }
  }

  return (
    <div className="space-y-6" dir="rtl">
      {/* Top Back & Action Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Button
          variant="outline"
          size="sm"
          nativeButton={false}
          className="h-9 w-fit"
          render={<Link href="/clinic-dashboard/tickets" />}
        >
          <ArrowRight className="me-1.5 size-4" />
          بازگشت به لیست تیکت‌ها
        </Button>

        {ticket.status !== "CLOSED" && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCloseDialogOpen(true)}
            className="h-9 w-fit text-destructive hover:text-destructive"
          >
            <Lock className="me-1.5 size-4" />
            بستن تیکت
          </Button>
        )}
      </div>

      {/* Ticket Header Card */}
      <Card>
        <CardHeader className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-lg md:text-xl">{ticket.subject}</CardTitle>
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
          <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs tabular-nums text-muted-foreground">
            <span>ثبت‌کننده: {ticket.creatorName}</span>
            <span>تاریخ ایجاد: {formatPersianDateTime(ticket.createdAt)}</span>
            <span>آخرین فعالیت: {formatPersianDateTime(ticket.updatedAt)}</span>
          </div>
        </CardHeader>
      </Card>

      {/* Conversation Messages */}
      <div className="space-y-4">
        {ticket.messages.map((msg) => {
          const isSupport = msg.isFromAdmin;

          return (
            <div
              key={msg.id}
              className={`flex flex-col ${
                isSupport ? "items-end" : "items-start"
              }`}
            >
              <div
                className={`w-full max-w-3xl rounded-2xl border p-4 shadow-xs ${
                  isSupport
                    ? "border-primary/30 bg-primary/5"
                    : "border-border bg-card"
                }`}
              >
                <div className="mb-2 flex items-center justify-between gap-2 border-b pb-2 text-xs">
                  <div className="flex items-center gap-2 font-semibold">
                    {isSupport ? (
                      <>
                        <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                          <Headset className="size-3.5" />
                        </span>
                        <span className="text-primary">{msg.senderName}</span>
                        <Badge variant="default" className="text-[10px]">
                          کارشناس پشتیبانی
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

      {/* Reply Box */}
      <Card>
        <CardContent className="p-4">
          {ticket.status === "CLOSED" ? (
            <div className="flex flex-col items-center justify-between gap-3 rounded-lg bg-muted/50 p-4 text-sm sm:flex-row">
              <span className="text-muted-foreground">
                این تیکت بسته شده است. در صورت ارسال پیام جدید، تیکت مجدداً باز خواهد شد.
              </span>
            </div>
          ) : null}

          <form onSubmit={handleSendReply} className="mt-2 space-y-4">
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="clinic-reply">ارسال پیام جدید</FieldLabel>
                <Textarea
                  id="clinic-reply"
                  rows={4}
                  value={replyBody}
                  onChange={(e) => setReplyBody(e.target.value)}
                  placeholder="پاسخ یا توضیحات تکمیلی خود را بنویسید..."
                  required
                />
              </Field>
            </FieldGroup>

            <div className="flex justify-end">
              <Button type="submit" disabled={sending || !replyBody.trim()} className="h-10">
                <Send className="me-1.5 size-4" />
                {sending ? "در حال ارسال..." : "ارسال پیام"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Confirm Close Dialog */}
      <ResponsiveDialog
        open={closeDialogOpen}
        onOpenChange={setCloseDialogOpen}
        drawerPosition="bottom"
      >
        <ResponsiveDialogContent dir="rtl" className="text-start sm:max-w-md">
          <ResponsiveDialogHeader className="text-start">
            <ResponsiveDialogTitle className="text-start">
              بستن تیکت پشتیبانی
            </ResponsiveDialogTitle>
            <ResponsiveDialogDescription className="text-start">
              آیا از بستن این تیکت اطمینان دارید؟ در آینده نیز می‌توانید با ارسال پیام مجدد آن را باز کنید.
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>

          <ResponsiveDialogPanel className="no-scrollbar max-h-[70vh] overflow-y-auto text-start">
            <p className="text-sm text-muted-foreground">
              عنوان تیکت: <strong className="text-foreground">{ticket.subject}</strong>
            </p>
          </ResponsiveDialogPanel>

          <ResponsiveDialogFooter className="gap-2 sm:justify-start">
            <Button
              type="button"
              variant="destructive"
              onClick={handleCloseTicket}
              disabled={closing}
              className="w-full sm:w-auto"
            >
              {closing ? "در حال بستن..." : "تایید و بستن تیکت"}
            </Button>
            <ResponsiveDialogDesktopOnly>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCloseDialogOpen(false)}
                disabled={closing}
              >
                انصراف
              </Button>
            </ResponsiveDialogDesktopOnly>
          </ResponsiveDialogFooter>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </div>
  );
}
