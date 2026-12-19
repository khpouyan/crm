// components/clinic-dashboard/common/user-appearance-sync.tsx
"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import {
  DEFAULT_THEME_PRESET_ID,
  applyShadcnThemePreset,
  getUserPresetStorageKey,
} from "../settings/panel-settings/theme-presets-section";
import {
  applyFontPreferences,
  getUserFontSizeStorageKey,
  getUserFontStorageKey,
} from "../settings/panel-settings/font-settings-section";

function readFontWithFallback(
  userKey: string,
  baseKey: string
): string | null {
  if (typeof window === "undefined") return null;
  const direct = window.localStorage.getItem(userKey);
  if (direct) return direct;
  return window.localStorage.getItem(baseKey);
}

export function UserAppearanceSync({ userId }: { userId?: string | null }) {
  const pathname = usePathname();

  React.useEffect(() => {
    if (typeof window === "undefined") return;

    // رنگ و تم هر کلینیک کاملاً ایزوله بر اساس clinicUserId است تا بین مراکز تداخل ایجاد نشود
    const presetKey = getUserPresetStorageKey(userId);
    const savedPreset =
      window.localStorage.getItem(presetKey) ||
      (!userId ? window.localStorage.getItem("clinito_shadcn_preset") : null) ||
      DEFAULT_THEME_PRESET_ID;
    applyShadcnThemePreset(savedPreset);

    const fontKey = getUserFontStorageKey(userId);
    const sizeKey = getUserFontSizeStorageKey(userId);
    const font = readFontWithFallback(fontKey, "clinito_panel_font");
    const fontSize = readFontWithFallback(sizeKey, "clinito_panel_font_size");

    if (font || fontSize) {
      applyFontPreferences(font || "iransansx", fontSize || "md");
    }
  }, [userId, pathname]);

  return null;
}
