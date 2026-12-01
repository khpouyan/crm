// components/clinic-dashboard/user-appearance-sync.tsx
"use client";

import * as React from "react";
import {
  applyShadcnThemePreset,
  getUserPresetStorageKey,
} from "./panel-settings/theme-presets-section";
import {
  applyFontPreferences,
  getUserFontSizeStorageKey,
  getUserFontStorageKey,
} from "./panel-settings/font-settings-section";

export function UserAppearanceSync({ userId }: { userId: string }) {
  React.useEffect(() => {
    const sync = () => {
      const presetKey = getUserPresetStorageKey(userId);
      const fontKey = getUserFontStorageKey(userId);
      const sizeKey = getUserFontSizeStorageKey(userId);

      const preset = window.localStorage.getItem(presetKey);
      const font = window.localStorage.getItem(fontKey);
      const fontSize = window.localStorage.getItem(sizeKey);

      if (preset) applyShadcnThemePreset(preset);
      if (font || fontSize) {
        applyFontPreferences(font || "iransansx", fontSize || "md");
      }
    };

    sync();

    const observer = new MutationObserver(() => {
      const presetKey = getUserPresetStorageKey(userId);
      const savedPreset = window.localStorage.getItem(presetKey);
      if (
        savedPreset &&
        document.documentElement.dataset.shadcnPreset !== savedPreset
      ) {
        applyShadcnThemePreset(savedPreset);
      }
    });

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "data-shadcn-preset"],
    });

    return () => observer.disconnect();
  }, [userId]);

  return null;
}
