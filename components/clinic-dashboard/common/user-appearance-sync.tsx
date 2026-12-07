// components/clinic-dashboard/user-appearance-sync.tsx
"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import {
  applyShadcnThemePreset,
  getUserPresetStorageKey,
} from "../settings/panel-settings/theme-presets-section";
import {
  applyFontPreferences,
  getUserFontSizeStorageKey,
  getUserFontStorageKey,
} from "../settings/panel-settings/font-settings-section";

function readStorageWithFallback(
  userKey: string,
  baseKey: string
): string | null {
  if (typeof window === "undefined") return null;
  const direct = window.localStorage.getItem(userKey);
  if (direct) return direct;
  const base = window.localStorage.getItem(baseKey);
  if (base) return base;

  const prefix = `${baseKey}:`;
  for (let i = 0; i < window.localStorage.length; i += 1) {
    const k = window.localStorage.key(i);
    if (k && k.startsWith(prefix)) {
      const val = window.localStorage.getItem(k);
      if (val) return val;
    }
  }
  return null;
}

export function UserAppearanceSync({ userId }: { userId?: string | null }) {
  const pathname = usePathname();

  React.useEffect(() => {
    const presetKey = getUserPresetStorageKey(userId);
    const fontKey = getUserFontStorageKey(userId);
    const sizeKey = getUserFontSizeStorageKey(userId);

    const preset = readStorageWithFallback(presetKey, "clinito_shadcn_preset");
    const font = readStorageWithFallback(fontKey, "clinito_panel_font");
    const fontSize = readStorageWithFallback(
      sizeKey,
      "clinito_panel_font_size"
    );

    if (preset) {
      applyShadcnThemePreset(preset);
    }
    if (font || fontSize) {
      applyFontPreferences(font || "iransansx", fontSize || "md");
    }
  }, [userId, pathname]);

  return null;
}
