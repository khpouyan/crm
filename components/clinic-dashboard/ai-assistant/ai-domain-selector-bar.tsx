// components/clinic-dashboard/ai-assistant/ai-domain-selector-bar.tsx
"use client";

import * as React from "react";
import Link from "next/link";
import {
  BarChart3,
  UserPlus,
  Receipt,
  Package,
  Layers,
  CalendarDays,
  SlidersHorizontal,
  Sparkles,
  Check,
  X,
} from "lucide-react";
import type {
  AiDomainKey,
  ClinicAiConfig,
  DomainPackSummary,
} from "@/lib/ai/domain-packs";

export interface AiDomainCatalogClient {
  coreBaseTokens: number;
  fallbackMetaTokens: number;
  fullModeTokens: number;
  packs: DomainPackSummary[];
}

interface AiDomainSelectorBarProps {
  config: ClinicAiConfig;
  catalog: AiDomainCatalogClient;
  selectedDomains: AiDomainKey[];
  onToggleDomain: (domain: AiDomainKey) => void;
  onClearDomains: () => void;
  disabled?: boolean;
  canManageSettings?: boolean;
}

const DOMAIN_ICONS: Record<AiDomainKey, React.ElementType> = {
  REPORTS: BarChart3,
  CLIENTS: UserPlus,
  INVOICE: Receipt,
  INVENTORY: Package,
  CATALOG: Layers,
  APPOINTMENTS: CalendarDays,
};

export function AiDomainSelectorBar({
  config,
  catalog,
  selectedDomains,
  onToggleDomain,
  onClearDomains,
  disabled = false,
  canManageSettings = false,
}: AiDomainSelectorBarProps) {
  const estimatedBaseTokens = React.useMemo(() => {
    if (selectedDomains.length === 0) {
      return 0;
    }
    const packSum = catalog.packs
      .filter((p) => selectedDomains.includes(p.key))
      .reduce((sum, p) => sum + p.estimatedTokens, 0);
    const hasAll = selectedDomains.length === catalog.packs.length;
    const fallbackExtra =
      !hasAll && config.allowAutoFallback ? catalog.fallbackMetaTokens : 0;
    return catalog.coreBaseTokens + packSum + fallbackExtra;
  }, [catalog, selectedDomains, config.allowAutoFallback]);

  const savingPercent = React.useMemo(() => {
    if (
      selectedDomains.length === 0 ||
      catalog.fullModeTokens <= 0 ||
      estimatedBaseTokens <= 0
    ) {
      return 0;
    }
    return Math.max(
      0,
      Math.round(
        ((catalog.fullModeTokens - estimatedBaseTokens) /
          catalog.fullModeTokens) *
          100
      )
    );
  }, [catalog.fullModeTokens, estimatedBaseTokens, selectedDomains.length]);

  if (config.optimizationMode === "FULL") {
    return null;
  }

  const isManualRequiredMissing =
    config.optimizationMode === "MANUAL" &&
    config.requireDomainSelection &&
    selectedDomains.length === 0;

  return (
    <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-border/60 bg-muted/25 px-3 py-2 text-[11px]">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
          <Sparkles className="size-3 text-primary" />
          <span>
            {config.optimizationMode === "MANUAL"
              ? isManualRequiredMissing
                ? "بخش را انتخاب کنید:"
                : "بخش فعال:"
              : "بخش:"}
          </span>
        </span>

        {catalog.packs.map((pack) => {
          const Icon = DOMAIN_ICONS[pack.key];
          const isSelected = selectedDomains.includes(pack.key);
          return (
            <button
              key={pack.key}
              type="button"
              disabled={disabled}
              onClick={() => onToggleDomain(pack.key)}
              title={`${pack.title} — ${pack.description} (حدود ${pack.estimatedTokens.toLocaleString("fa-IR")} توکن)`}
              className={`inline-flex h-6 items-center gap-1 rounded-lg border px-2 text-[11px] font-medium transition-colors disabled:opacity-50 ${
                isSelected
                  ? "border-primary bg-primary text-primary-foreground shadow-2xs"
                  : isManualRequiredMissing
                  ? "border-amber-500/50 bg-amber-500/10 text-amber-800 hover:bg-amber-500/20 dark:text-amber-300"
                  : "border-border/70 bg-background/80 text-muted-foreground hover:border-primary/40 hover:text-foreground"
              }`}
            >
              {isSelected ? (
                <Check className="size-3 shrink-0" />
              ) : (
                <Icon className="size-3 shrink-0" />
              )}
              <span>{pack.shortTitle}</span>
              {config.showTokenEstimates && (
                <span
                  className={`text-[10px] tabular-nums ${
                    isSelected ? "opacity-85" : "opacity-70"
                  }`}
                >
                  ~{pack.estimatedTokens.toLocaleString("fa-IR")}
                </span>
              )}
            </button>
          );
        })}

        {selectedDomains.length > 0 && (
          <button
            type="button"
            disabled={disabled}
            onClick={onClearDomains}
            className="inline-flex h-6 items-center gap-0.5 rounded-lg px-1.5 text-[10px] text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
            title={
              config.optimizationMode === "AUTO"
                ? "بازگشت به تشخیص هوشمند خودکار"
                : "پاک کردن انتخاب‌ها"
            }
          >
            <X className="size-3" />
            <span>
              {config.optimizationMode === "AUTO" ? "خودکار" : "پاک"}
            </span>
          </button>
        )}
      </div>

      <div className="flex items-center gap-2 text-[10px] text-muted-foreground tabular-nums">
        {config.showTokenEstimates && (
          <span>
            {selectedDomains.length > 0 ? (
              <>
                پایه:{" "}
                <strong className="text-foreground">
                  ~{estimatedBaseTokens.toLocaleString("fa-IR")}
                </strong>{" "}
                توکن
                {savingPercent > 0 && (
                  <span className="ms-1 font-semibold text-emerald-700 dark:text-emerald-400">
                    ({savingPercent.toLocaleString("fa-IR")}٪-)
                  </span>
                )}
              </>
            ) : config.optimizationMode === "AUTO" ? (
              <span className="text-emerald-700 dark:text-emerald-400">
                تشخیص هوشمند خودکار فعال
              </span>
            ) : isManualRequiredMissing ? (
              <span className="font-medium text-amber-700 dark:text-amber-400">
                انتخاب حداقل یک بخش الزامی است
              </span>
            ) : (
              <span>بر اساس ادامه گفتگو</span>
            )}
          </span>
        )}

        {canManageSettings && (
          <Link
            href="/clinic-dashboard/settings/ai-assistant"
            className="inline-flex items-center gap-0.5 rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            title="تنظیمات بهینه‌سازی مصرف توکن دستیار هوشمند"
          >
            <SlidersHorizontal className="size-3" />
          </Link>
        )}
      </div>
    </div>
  );
}
