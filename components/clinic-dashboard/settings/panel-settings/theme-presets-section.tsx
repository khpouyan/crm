"use client"

import * as React from "react"
import { useTheme } from "next-themes"
import { Building2, Check, Moon, Monitor, Palette, Sparkles, Sun } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { toastManager } from "@/components/ui/toast"
import { cn } from "@/lib/core/utils"

export interface ShadcnThemePreset {
  id: string
  name: string
  categoryTag: string
  description: string
  primaryHex: string
  ringHex: string
  accentBgHex: string
  surfaceHex: string
  textHex: string
}

export const DEFAULT_THEME_PRESET_ID = "violet-clinic"

export const SHADCN_THEME_PRESETS: ShadcnThemePreset[] = [
  {
    id: "claude-warm",
    name: "کلاد (Claude گرم و مینیمال)",
    categoryTag: "سبک کلاد",
    description: "ته‌رنگ گرم و کاغذی با رنگ مسی/تراکوتای ملایم برای خوانایی بالا و خستگی کمتر چشم",
    primaryHex: "#c96442",
    ringHex: "#d97757",
    accentBgHex: "#f5f0e8",
    surfaceHex: "#faf9f5",
    textHex: "#1f1d1a",
  },
  {
    id: "crm-ocean",
    name: "CRM اقیانوسی (Ocean Blue)",
    categoryTag: "استاندارد CRM",
    description: "آبی اقیانوسی شفاف و حرفه‌ای مناسب مدیریت مراجعین، پیگیری‌ها و داشبورد CRM",
    primaryHex: "#0284c7",
    ringHex: "#0ea5e9",
    accentBgHex: "#e0f2fe",
    surfaceHex: "#f8fafc",
    textHex: "#0f172a",
  },
  {
    id: "crm-indigo",
    name: "CRM نیلی سازمانی (Indigo)",
    categoryTag: "سازمانی",
    description: "نیلی عمیق و منظم برای محیط‌های چندشعبه، گردش کار تیمی و گزارش‌گیری دقیق",
    primaryHex: "#4f46e5",
    ringHex: "#6366f1",
    accentBgHex: "#eef2ff",
    surfaceHex: "#f8fafc",
    textHex: "#1e1b4b",
  },
  {
    id: "crm-amber",
    name: "CRM کهربایی گرم (Warm Amber)",
    categoryTag: "فروش و پیگیری",
    description: "کهربایی گرم و پرانرژی برای پیگیری نوبت‌ها، سرنخ‌ها و وضعیت‌های عملیاتی",
    primaryHex: "#d97706",
    ringHex: "#f59e0b",
    accentBgHex: "#fef3c7",
    surfaceHex: "#fffbeb",
    textHex: "#292524",
  },
  {
    id: "crm-slate",
    name: "CRM زغالی مینیمال (Slate)",
    categoryTag: "مینیمال",
    description: "طوسی زغالی متعادل و کم‌حاشیه با تمرکز کامل روی جداول و داده‌های عملیاتی",
    primaryHex: "#334155",
    ringHex: "#64748b",
    accentBgHex: "#f1f5f9",
    surfaceHex: "#ffffff",
    textHex: "#0f172a",
  },
  {
    id: "zinc-neutral",
    name: "Zinc کلاسیک (دیفالت shadcn)",
    categoryTag: "کلاسیک",
    description: "طراحی خنثی، شفاف و استاندارد سبک shadcn/ui",
    primaryHex: "#18181b",
    ringHex: "#71717a",
    accentBgHex: "#f4f4f5",
    surfaceHex: "#ffffff",
    textHex: "#09090b",
  },
  {
    id: "violet-clinic",
    name: "Violet مدرن کلینیک",
    categoryTag: "کلینیک",
    description: "پالت بنفش و یاسی نرم مناسب داشبوردهای درمانی و زیبایی",
    primaryHex: "#7c3aed",
    ringHex: "#8b5cf6",
    accentBgHex: "#f5f3ff",
    surfaceHex: "#faf5ff",
    textHex: "#1e1b4b",
  },
  {
    id: "emerald-medical",
    name: "Emerald درمانی و سلامت",
    categoryTag: "درمانی",
    description: "رنگ سبز زمردی آرامش‌بخش با کنتراست خوانا ویژه مراکز درمانی",
    primaryHex: "#059669",
    ringHex: "#10b981",
    accentBgHex: "#ecfdf5",
    surfaceHex: "#f0fdf4",
    textHex: "#064e3b",
  },
  {
    id: "rose-beauty",
    name: "Rose کلینیک زیبایی",
    categoryTag: "زیبایی",
    description: "پالت رز و سرخابی لطیف ویژه مراکز پوست، مو و زیبایی",
    primaryHex: "#e11d48",
    ringHex: "#f43f5e",
    accentBgHex: "#fff1f2",
    surfaceHex: "#fffafa",
    textHex: "#4c0519",
  },
]

const PRESET_STORAGE_PREFIX = "clinito_shadcn_preset"

export function getUserPresetStorageKey(userId?: string | null) {
  return userId ? `${PRESET_STORAGE_PREFIX}:${userId}` : PRESET_STORAGE_PREFIX
}

export function applyShadcnThemePreset(presetId: string) {
  if (typeof document === "undefined") return
  const preset =
    SHADCN_THEME_PRESETS.find((p) => p.id === presetId) ||
    SHADCN_THEME_PRESETS.find((p) => p.id === DEFAULT_THEME_PRESET_ID) ||
    SHADCN_THEME_PRESETS[0]
  const root = document.documentElement
  root.setAttribute("data-shadcn-preset", preset.id)
  root.style.setProperty("--primary", preset.primaryHex)
  root.style.setProperty("--ring", preset.ringHex)
}

export function ThemePresetsSection({
  userId,
  clinicName,
}: {
  userId?: string | null
  clinicName?: string
}) {
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = React.useState(false)
  const [selectedPreset, setSelectedPreset] = React.useState<string>(
    DEFAULT_THEME_PRESET_ID
  )

  React.useEffect(() => {
    setMounted(true)
    const key = getUserPresetStorageKey(userId)
    const saved =
      window.localStorage.getItem(key) ||
      (!userId ? window.localStorage.getItem(PRESET_STORAGE_PREFIX) : null) ||
      DEFAULT_THEME_PRESET_ID
    setSelectedPreset(saved)
    applyShadcnThemePreset(saved)
  }, [userId])

  function handleSelectPreset(presetId: string) {
    const preset = SHADCN_THEME_PRESETS.find((p) => p.id === presetId)
    setSelectedPreset(presetId)
    window.localStorage.setItem(getUserPresetStorageKey(userId), presetId)
    applyShadcnThemePreset(presetId)
    toastManager.add({
      type: "success",
      title: "قالب اختصاصی مرکز ذخیره شد",
      description: clinicName
        ? `قالب «${preset?.name || presetId}» فقط برای «${clinicName}» اعمال شد.`
        : `قالب «${preset?.name || presetId}» روی پنل اعمال شد.`,
    })
  }

  function handleModeSelect(mode: "light" | "dark" | "system") {
    setTheme(mode)
    const key = getUserPresetStorageKey(userId)
    const currentPreset =
      window.localStorage.getItem(key) ||
      selectedPreset ||
      DEFAULT_THEME_PRESET_ID
    applyShadcnThemePreset(currentPreset)
    const label =
      mode === "light" ? "روشن" : mode === "dark" ? "تیره" : "سیستمی"
    toastManager.add({
      type: "success",
      title: "حالت نمایش ذخیره شد",
      description: `حالت «${label}» برای پنل فعال شد.`,
    })
  }

  return (
    <div className="space-y-5 rounded-2xl border border-border/80 bg-card p-5 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary dark:bg-primary/20">
            <Palette className="size-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold text-foreground">
                مدیریت قالب‌ها و پالت‌های رنگ CRM
              </h2>
              {clinicName ? (
                <Badge variant="secondary" className="gap-1 text-[11px] font-medium">
                  <Building2 className="size-3" />
                  اختصاصی {clinicName}
                </Badge>
              ) : null}
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              انتخاب رنگ اختصاصی برای هر مرکز تا هنگام جابه‌جایی بین کلینیک‌ها دچار اشتباه نشوید
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 rounded-xl border border-border/80 bg-muted/40 p-1">
          <Button
            type="button"
            size="sm"
            variant={mounted && theme === "light" ? "default" : "ghost"}
            className="h-8 gap-1 rounded-lg text-xs"
            onClick={() => handleModeSelect("light")}
          >
            <Sun className="size-3.5" />
            روشن
          </Button>
          <Button
            type="button"
            size="sm"
            variant={mounted && theme === "dark" ? "default" : "ghost"}
            className="h-8 gap-1 rounded-lg text-xs"
            onClick={() => handleModeSelect("dark")}
          >
            <Moon className="size-3.5" />
            تیره
          </Button>
          <Button
            type="button"
            size="sm"
            variant={mounted && theme === "system" ? "default" : "ghost"}
            className="h-8 gap-1 rounded-lg text-xs"
            onClick={() => handleModeSelect("system")}
          >
            <Monitor className="size-3.5" />
            سیستم
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        {SHADCN_THEME_PRESETS.map((preset) => {
          const active = selectedPreset === preset.id
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleSelectPreset(preset.id)}
              className={cn(
                "group flex flex-col justify-between gap-3.5 rounded-xl border p-4 text-start transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active
                  ? "border-primary bg-primary/8 ring-2 ring-primary/20"
                  : "border-border/80 bg-muted/20 hover:border-border hover:bg-muted/40"
              )}
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="flex size-6 shrink-0 items-center justify-center rounded-full border border-black/10 shadow-2xs dark:border-white/15"
                      style={{ backgroundColor: preset.primaryHex }}
                    >
                      {preset.id === "claude-warm" ? (
                        <Sparkles className="size-3 text-white" />
                      ) : null}
                    </span>
                    <span className="text-xs font-bold text-foreground sm:text-sm">
                      {preset.name}
                    </span>
                  </div>
                  {active ? (
                    <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                      <Check className="size-3" />
                    </span>
                  ) : null}
                </div>

                {/* مینی پیش‌نمایش پالت */}
                <div
                  className="flex items-center justify-between rounded-lg border border-black/10 px-3 py-2 text-[11px]"
                  style={{
                    backgroundColor: preset.surfaceHex,
                    color: preset.textHex,
                  }}
                >
                  <span className="font-medium">پیش‌نمایش کارت CRM</span>
                  <div className="flex items-center gap-1.5">
                    <span
                      className="rounded-md px-2 py-0.5 text-[10px] font-semibold"
                      style={{
                        backgroundColor: preset.accentBgHex,
                        color: preset.primaryHex,
                      }}
                    >
                      {preset.categoryTag}
                    </span>
                    <span
                      className="size-3 rounded-full"
                      style={{ backgroundColor: preset.primaryHex }}
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-end justify-between gap-2">
                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  {preset.description}
                </p>
                <Badge variant="outline" className="shrink-0 text-[10px] font-normal">
                  {preset.categoryTag}
                </Badge>
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
