import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "پرتال مراجعین کلینیتو",
    short_name: "کلینیتو",
    description: "مدیریت نوبت‌ها، سوابق خدمات، کیف پول و پیام‌های کلینیک‌ها",
    start_url: "/dashboard",
    scope: "/dashboard",
    display: "standalone",
    orientation: "portrait",
    dir: "rtl",
    lang: "fa-IR",
    background_color: "#ffffff",
    theme_color: "#0f172a",
    icons: [
      {
        src: "/favicon.ico",
        sizes: "64x64 32x32 24x24 16x16",
        type: "image/x-icon",
      },
    ],
  };
}
