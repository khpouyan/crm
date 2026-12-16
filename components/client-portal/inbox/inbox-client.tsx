"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  CalendarClock,
  CheckCheck,
  Gift,
  PhoneCall,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toastManager } from "@/components/ui/toast";
import { formatJalali } from "@/lib/localization/jalali";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "@/app/dashboard/(portal)/inbox/actions";
import { PushNotificationCard } from "./push-notification-card";

export interface InboxNotificationItem {
  id: string;
  clinicId: string | null;
  clinicName: string | null;
  title: string;
  body: string;
  type: string;
  isRead: boolean;
  createdAtIso: string;
}

function getTypeIcon(type: string) {
  switch (type) {
    case "APPOINTMENT":
      return CalendarClock;
    case "WALLET":
      return Wallet;
    case "REWARD":
      return Gift;
    case "CALL_CENTER":
      return PhoneCall;
    default:
      return Bell;
  }
}

export function InboxClient({
  notifications,
  clinics,
}: {
  notifications: InboxNotificationItem[];
  clinics: Array<{ id: string; name: string }>;
}) {
  const router = useRouter();
  const [clinicFilter, setClinicFilter] = useState("ALL");
  const [readFilter, setReadFilter] = useState("ALL");
  const [isPending, startTransition] = useTransition();

  const clinicItems = useMemo(
    () => [
      { value: "ALL", label: "همه کلینیک‌ها" },
      ...clinics.map((c) => ({ value: c.id, label: c.name })),
    ],
    [clinics]
  );

  const readItems = [
    { value: "ALL", label: "همه پیام‌ها" },
    { value: "UNREAD", label: "خوانده‌نشده" },
    { value: "READ", label: "خوانده‌شده" },
  ];

  const filtered = useMemo(() => {
    return notifications.filter((n) => {
      if (clinicFilter !== "ALL" && n.clinicId !== clinicFilter) return false;
      if (readFilter === "UNREAD" && n.isRead) return false;
      if (readFilter === "READ" && !n.isRead) return false;
      return true;
    });
  }, [notifications, clinicFilter, readFilter]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const handleMarkRead = (id: string) => {
    startTransition(async () => {
      await markNotificationReadAction(id);
      router.refresh();
    });
  };

  const handleMarkAllRead = () => {
    startTransition(async () => {
      const res = await markAllNotificationsReadAction();
      if (res.success) {
        toastManager.add({
          type: "success",
          title: "همه پیام‌ها خوانده شدند",
        });
        router.refresh();
      }
    });
  };

  return (
    <div className="space-y-5">
      <PushNotificationCard />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={clinicFilter}
            items={clinicItems}
            onValueChange={(v) => setClinicFilter(v || "ALL")}
          >
            <SelectTrigger className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {clinicItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={readFilter}
            items={readItems}
            onValueChange={(v) => setReadFilter(v || "ALL")}
          >
            <SelectTrigger className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {readItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {unreadCount > 0 && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full gap-1.5 sm:w-auto"
            onClick={handleMarkAllRead}
            disabled={isPending}
          >
            <CheckCheck className="size-4" />
            علامت‌گذاری همه به عنوان خوانده‌شده
          </Button>
        )}
      </div>

      {filtered.length === 0 ? (
        <Card className="border-dashed border-border shadow-none">
          <CardContent className="flex flex-col items-center justify-center gap-2 py-12 text-center">
            <Bell className="size-8 text-muted-foreground/60" />
            <p className="text-sm text-muted-foreground">
              پیامی برای نمایش در این بخش وجود ندارد.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((item) => {
            const Icon = getTypeIcon(item.type);
            return (
              <Card
                key={item.id}
                onClick={() => {
                  if (!item.isRead) handleMarkRead(item.id);
                }}
                className={`cursor-pointer border-border/80 shadow-none transition-colors ${
                  item.isRead ? "bg-card" : "border-primary/35 bg-primary/5"
                }`}
              >
                <CardContent className="flex items-start gap-3 p-4">
                  <div
                    className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${
                      item.isRead
                        ? "bg-muted text-muted-foreground"
                        : "bg-primary text-primary-foreground"
                    }`}
                  >
                    <Icon className="size-4" />
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-bold">{item.title}</p>
                      <span className="text-[11px] text-muted-foreground">
                        {formatJalali(new Date(item.createdAtIso))}
                      </span>
                    </div>

                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {item.body}
                    </p>

                    <div className="flex items-center gap-2 pt-1">
                      {item.clinicName && (
                        <Badge variant="outline" className="text-[10px]">
                          {item.clinicName}
                        </Badge>
                      )}
                      {!item.isRead && (
                        <Badge variant="default" className="text-[10px]">
                          جدید
                        </Badge>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
