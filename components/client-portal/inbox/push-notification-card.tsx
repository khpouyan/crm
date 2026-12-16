"use client";

import { useEffect, useState, useTransition } from "react";
import { BellOff, BellRing, Send, Smartphone } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toastManager } from "@/components/ui/toast";
import {
  removePushSubscriptionAction,
  savePushSubscriptionAction,
  sendTestPushNotificationAction,
} from "@/app/dashboard/(portal)/inbox/actions";

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function PushNotificationCard() {
  const [supported, setSupported] = useState(false);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [needsIosInstall, setNeedsIosInstall] = useState(false);
  const [isPending, startTransition] = useTransition();

  const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() || "";

  useEffect(() => {
    const isIos =
      /iPad|iPhone|iPod/.test(navigator.userAgent) &&
      !("MSStream" in window);
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as unknown as { standalone?: boolean }).standalone === true;

    if (isIos && !isStandalone) {
      setNeedsIosInstall(true);
    }

    const canPush =
      "serviceWorker" in navigator &&
      "PushManager" in window &&
      "Notification" in window;

    setSupported(canPush);

    if (!canPush) return;

    navigator.serviceWorker
      .register("/sw.js")
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => {
        setIsSubscribed(Boolean(sub));
      })
      .catch(() => {});
  }, []);

  const handleSubscribe = () => {
    if (!vapidPublicKey) {
      toastManager.add({
        type: "error",
        title: "کلید VAPID تنظیم نشده است",
        description:
          "مقدار NEXT_PUBLIC_VAPID_PUBLIC_KEY را در فایل .env تنظیم کنید.",
      });
      return;
    }

    startTransition(async () => {
      try {
        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
          toastManager.add({
            type: "error",
            title: "مجوز اعلان رد شد",
            description: "برای دریافت پوش نوتیفیکیشن، دسترسی اعلان را در مرورگر مجاز کنید.",
          });
          return;
        }

        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey) as BufferSource,
        });

        const json = sub.toJSON();
        const res = await savePushSubscriptionAction({
          endpoint: sub.endpoint,
          p256dh: json.keys?.p256dh ?? "",
          auth: json.keys?.auth ?? "",
          userAgent: navigator.userAgent,
        });

        if (!res.success) {
          toastManager.add({
            type: "error",
            title: "خطا در فعال‌سازی اعلان",
            description: res.error,
          });
          return;
        }

        setIsSubscribed(true);
        toastManager.add({
          type: "success",
          title: "پوش نوتیفیکیشن فعال شد",
          description: "از این پس اعلان‌های کلینیک‌ها را روی این دستگاه دریافت می‌کنید.",
        });
      } catch (err) {
        console.error("Push subscribe error:", err);
        toastManager.add({
          type: "error",
          title: "خطا در فعال‌سازی اعلان",
          description: "مرورگر شما اجازه ثبت اشتراک اعلان را نداد.",
        });
      }
    });
  };

  const handleUnsubscribe = () => {
    startTransition(async () => {
      try {
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.getSubscription();
        if (sub) {
          await removePushSubscriptionAction(sub.endpoint);
          await sub.unsubscribe();
        }
        setIsSubscribed(false);
        toastManager.add({
          type: "success",
          title: "اعلان‌ها غیرفعال شد",
          description: "پوش نوتیفیکیشن برای این دستگاه خاموش شد.",
        });
      } catch {
        toastManager.add({
          type: "error",
          title: "خطا",
          description: "امکان غیرفعال‌سازی اعلان وجود نداشت.",
        });
      }
    });
  };

  const handleSendTest = () => {
    startTransition(async () => {
      const res = await sendTestPushNotificationAction();
      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "ارسال اعلان تستی ناموفق بود",
          description: res.error,
        });
        return;
      }
      toastManager.add({
        type: "success",
        title: "اعلان تستی ارسال شد",
        description: "اعلان باید تا چند لحظه دیگر روی دستگاه شما ظاهر شود.",
      });
    });
  };

  if (needsIosInstall) {
    return (
      <Card className="border-primary/25 bg-primary/5 shadow-none">
        <CardContent className="flex items-start gap-3 p-4 text-xs">
          <Smartphone className="mt-0.5 size-5 shrink-0 text-primary" />
          <div className="space-y-1">
            <p className="font-semibold text-foreground">
              فعال‌سازی اعلان در آیفون (iOS)
            </p>
            <p className="text-muted-foreground">
              برای دریافت پوش نوتیفیکیشن روی آیفون، ابتدا دکمه <strong>Share</strong> را بزنید و گزینه{" "}
              <strong>Add to Home Screen</strong> را انتخاب کنید، سپس اپلیکیشن را از صفحه اصلی باز کنید.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!supported) return null;

  return (
    <Card className="border-border/80 shadow-none">
      <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            {isSubscribed ? (
              <BellRing className="size-5" />
            ) : (
              <BellOff className="size-5" />
            )}
          </div>
          <div>
            <p className="text-sm font-semibold">
              {isSubscribed
                ? "پوش نوتیفیکیشن روی این دستگاه فعال است"
                : "دریافت اعلان زنده (پوش نوتیفیکیشن)"}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {isSubscribed
                ? "تغییرات نوبت، شارژ کیف پول و پیام‌های کلینیک‌ها را آنی دریافت می‌کنید."
                : "با فعال‌سازی، بدون نیاز به باز بودن سایت از پیام‌های کلینیک‌ها مطلع شوید."}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isSubscribed ? (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={handleSendTest}
                disabled={isPending}
              >
                <Send className="size-3.5" />
                تست اعلان
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={handleUnsubscribe}
                disabled={isPending}
              >
                غیرفعال‌سازی
              </Button>
            </>
          ) : (
            <Button
              type="button"
              size="sm"
              className="w-full gap-1.5 sm:w-auto"
              onClick={handleSubscribe}
              disabled={isPending}
            >
              <BellRing className="size-4" />
              {isPending ? "در حال فعال‌سازی..." : "فعال‌سازی اعلان‌ها"}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
