self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  if (!event.data) return;

  let payload = {
    title: "کلینیتو",
    body: "پیام جدیدی در پرتال مراجعین دارید.",
    url: "/dashboard/inbox",
    icon: "/favicon.ico",
    tag: "clinito-push",
    appointmentId: null,
    clinicId: null,
    isReminder: false,
  };

  try {
    const parsed = event.data.json();
    payload = { ...payload, ...parsed };
  } catch {
    payload.body = event.data.text();
  }

  const actions =
    payload.isReminder && payload.appointmentId
      ? [
          { action: "confirm_attendance", title: "حتماً میام" },
          { action: "cancel_request", title: "درخواست لغو" },
        ]
      : [];

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: payload.icon || "/favicon.ico",
      badge: "/favicon.ico",
      tag: payload.tag || "clinito-push",
      renotify: true,
      vibrate: [200, 100, 200],
      dir: "rtl",
      lang: "fa-IR",
      actions,
      data: {
        url: payload.url || "/dashboard/inbox",
        appointmentId: payload.appointmentId || null,
        clinicId: payload.clinicId || null,
      },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  const baseUrl = data.url || "/dashboard/inbox";

  if (event.action === "confirm_attendance" && data.appointmentId) {
    event.waitUntil(
      fetch("/api/push/appointment-action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          appointmentId: data.appointmentId,
          clinicId: data.clinicId,
          action: "CONFIRM",
        }),
      }).catch(() => {})
    );
    return;
  }

  let targetUrl = baseUrl;
  if (event.action === "cancel_request" && data.appointmentId) {
    const sep = baseUrl.includes("?") ? "&" : "?";
    targetUrl = `${baseUrl}${sep}openCancel=${encodeURIComponent(data.appointmentId)}`;
  }

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if (client.url.includes("/dashboard") && "focus" in client) {
            if ("navigate" in client) {
              client.navigate(targetUrl);
            }
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
      })
  );
});
