"use client"

import * as React from "react"
import { useSearchParams } from "next/navigation"
import { ClipboardCheck, Hash, Palette } from "lucide-react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { CompletenessStep1Section } from "./completeness-step1-section"
import { FontSettingsSection } from "./font-settings-section"
import { NumberingSettingsSection } from "./numbering-settings-section"
import { ThemePresetsSection } from "./theme-presets-section"

interface PanelSettingsClientProps {
  userId?: string | null
  clinicName?: string
  canManageFiles?: boolean
  numbering: {
    fileNumberAutoEnabled: boolean
    fileNumberStartFrom: number
    invoiceNumberAutoEnabled: boolean
    invoiceNumberStartFrom: number
  }
  completenessConfig: Record<string, unknown>
}

export function PanelSettingsClient({
  userId,
  clinicName,
  canManageFiles = false,
  numbering,
  completenessConfig,
}: PanelSettingsClientProps) {
  const searchParams = useSearchParams()
  const isFilesSection = searchParams.get("tab") === "files"
  const [fileTab, setFileTab] = React.useState<"numbering" | "completeness">(
    "numbering"
  )

  if (isFilesSection && canManageFiles) {
    return (
      <div key="files-section" className="space-y-6 p-4 md:p-0" dir="rtl">
        <div>
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
            تنظیمات پرونده‌ها
          </h1>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            مدیریت شماره‌گذاری پرونده و فاکتور و تعیین معیارهای تکمیل یا ناقص بودن پرونده مراجعین
          </p>
        </div>

        <Tabs
          value={fileTab}
          onValueChange={(v) =>
            setFileTab(v === "completeness" ? "completeness" : "numbering")
          }
          dir="rtl"
          className="space-y-4"
        >
          <TabsList className="flex w-full flex-wrap justify-start gap-1 [&_[data-slot=tabs-indicator]]:hidden">
            <TabsTrigger
              value="numbering"
              className="gap-1.5 data-[active]:bg-primary data-[active]:text-primary-foreground data-[active]:shadow-xs"
            >
              <Hash className="size-3.5" />
              شماره پرونده و فاکتور
            </TabsTrigger>
            <TabsTrigger
              value="completeness"
              className="gap-1.5 data-[active]:bg-primary data-[active]:text-primary-foreground data-[active]:shadow-xs"
            >
              <ClipboardCheck className="size-3.5" />
              تکمیل / ناقص بودن پرونده
            </TabsTrigger>
          </TabsList>

          <TabsContent value="numbering">
            <NumberingSettingsSection initialData={numbering} />
          </TabsContent>

          <TabsContent value="completeness">
            <CompletenessStep1Section initialConfig={completenessConfig} />
          </TabsContent>
        </Tabs>
      </div>
    )
  }

  return (
    <div key="appearance-section" className="space-y-6 p-4 md:p-0" dir="rtl">
      <div>
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
          تنظیمات ظاهری
        </h1>
        <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
          سفارشی‌سازی استایل کلاد و پالت‌های CRM و انتخاب فونت و اندازه فونت پنل
        </p>
      </div>

      <Tabs defaultValue="appearance" dir="rtl" className="space-y-4">
        <TabsList className="flex w-full flex-wrap justify-start gap-1 [&_[data-slot=tabs-indicator]]:hidden">
          <TabsTrigger
            value="appearance"
            className="gap-1.5 data-[active]:bg-primary data-[active]:text-primary-foreground data-[active]:shadow-xs"
          >
            <Palette className="size-3.5" />
            قالب و فونت
          </TabsTrigger>
        </TabsList>

        <TabsContent value="appearance" className="space-y-5">
          <ThemePresetsSection userId={userId} clinicName={clinicName} />
          <FontSettingsSection userId={userId} />
        </TabsContent>
      </Tabs>
    </div>
  )
}
