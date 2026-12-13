"use client"

import { useState, useTransition } from "react"
import {
  Gift,
  Percent,
  Plus,
  Pencil,
  Trash2,
  Coins,
  Calendar,
  Tag,
  Copy,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { toastManager } from "@/components/ui/toast"
import { formatJalali } from "@/lib/localization/jalali"
import {
  toggleDiscountCodeStatusAction,
  deleteDiscountCodeAction,
  toggleCashbackRuleStatusAction,
  deleteCashbackRuleAction,
  updateDiscountGlobalSettingsAction,
} from "@/app/clinic-dashboard/(dashboard)/discounts/actions"
import {
  DiscountFormDialog,
  type DiscountCodeItem,
} from "./discount-form-dialog"
import {
  CashbackFormDialog,
  type CashbackRuleItem,
} from "./cashback-form-dialog"

interface ServiceOption {
  id: string
  title: string
  subServices: { id: string; title: string; price: number }[]
}

interface DiscountsClientProps {
  initialAllowCombine: boolean
  discountCodes: DiscountCodeItem[]
  cashbackRules: CashbackRuleItem[]
  services: ServiceOption[]
  clients: { id: string; label: string }[]
  staffs: { id: string; label: string }[]
}

export function DiscountsClient({
  initialAllowCombine,
  discountCodes,
  cashbackRules,
  services,
  clients,
  staffs,
}: DiscountsClientProps) {
  const [isPending, startTransition] = useTransition()
  const [activeTab, setActiveTab] = useState("discounts")
  const [allowCombine, setAllowCombine] = useState(initialAllowCombine)

  const [discountDialogOpen, setDiscountDialogOpen] = useState(false)
  const [editingDiscount, setEditingDiscount] = useState<DiscountCodeItem | null>(null)

  const [cashbackDialogOpen, setCashbackDialogOpen] = useState(false)
  const [editingCashback, setEditingCashback] = useState<CashbackRuleItem | null>(null)

  function handleToggleCombine(checked: boolean) {
    setAllowCombine(checked)
    startTransition(async () => {
      const res = await updateDiscountGlobalSettingsAction(checked)
      if (!res.success) {
        setAllowCombine(!checked)
        toastManager.add({
          type: "error",
          title: "خطا در ذخیره تنظیمات",
          description: res.error,
        })
      } else {
        toastManager.add({
          type: "success",
          title: "تنظیمات ذخیره شد",
          description: checked
            ? "استفاده همزمان از کد تخفیف و کش‌بک فعال شد."
            : "استفاده همزمان از کد تخفیف و کش‌بک غیرفعال شد.",
        })
      }
    })
  }

  function handleCopyCode(code: string) {
    navigator.clipboard.writeText(code)
    toastManager.add({
      type: "success",
      title: "کد کپی شد",
      description: `کد ${code} در حافظه کپی شد.`,
    })
  }

  return (
    <div className="space-y-6">
      {/* هدر صفحه */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-extrabold text-foreground">
            <Gift className="size-5 text-primary" />
            تخفیف‌ها و جایزه‌ها
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            مدیریت کدهای تخفیف هوشمند و قوانین کش‌بک (بازگشت وجه به کیف پول مراجعین).
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {activeTab === "discounts" ? (
            <Button
              type="button"
              onClick={() => {
                setEditingDiscount(null)
                setDiscountDialogOpen(true)
              }}
              className="w-full gap-1.5 sm:w-auto"
            >
              <Plus className="size-4" />
              ایجاد کد تخفیف
            </Button>
          ) : (
            <Button
              type="button"
              onClick={() => {
                setEditingCashback(null)
                setCashbackDialogOpen(true)
              }}
              className="w-full gap-1.5 sm:w-auto"
            >
              <Plus className="size-4" />
              ساخت کش‌بک
            </Button>
          )}
        </div>
      </div>

      {/* تنظیم عمومی تجمیع کد تخفیف و کش‌بک */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card px-4 py-3.5 shadow-2xs">
        <div>
          <div className="text-sm font-bold">
            امکان استفاده همزمان از کد تخفیف و کش‌بک روی یک فاکتور
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            به‌صورت پیش‌فرض غیرفعال است؛ در صورت فعال بودن، مراجع می‌تواند همزمان از هر دو مزیت استفاده کند.
          </p>
        </div>
        <Switch
          disabled={isPending}
          checked={allowCombine}
          onCheckedChange={(v) => handleToggleCombine(Boolean(v))}
        />
      </div>

      {/* تب‌های اصلی */}
      <Tabs value={activeTab} onValueChange={setActiveTab} dir="rtl">
        <TabsList className="grid w-full max-w-md grid-cols-2 [&_[data-slot=tabs-indicator]]:hidden">
          <TabsTrigger
            value="discounts"
            className="gap-2 data-[active]:bg-primary data-[active]:text-primary-foreground data-[active]:shadow-xs"
          >
            <Percent className="size-4" />
            کدهای تخفیف ({discountCodes.length.toLocaleString("fa-IR")})
          </TabsTrigger>
          <TabsTrigger
            value="cashback"
            className="gap-2 data-[active]:bg-primary data-[active]:text-primary-foreground data-[active]:shadow-xs"
          >
            <Coins className="size-4" />
            کش‌بک ({cashbackRules.length.toLocaleString("fa-IR")})
          </TabsTrigger>
        </TabsList>

        {/* تب ۱: لیست کدهای تخفیف */}
        <TabsContent value="discounts" className="mt-4">
          {discountCodes.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed bg-card py-14 text-center">
              <Tag className="mb-3 size-10 text-muted-foreground/40" />
              <p className="text-sm font-bold">هنوز کد تخفیفی ثبت نشده است</p>
              <p className="mt-1 text-xs text-muted-foreground">
                اولین کد تخفیف کلینیک را با شرایط دلخواه ایجاد کنید.
              </p>
              <Button
                type="button"
                className="mt-4 gap-1.5"
                onClick={() => {
                  setEditingDiscount(null)
                  setDiscountDialogOpen(true)
                }}
              >
                <Plus className="size-4" />
                ایجاد کد تخفیف
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {discountCodes.map((item) => {
                const now = new Date()
                const isExpired = new Date(item.validTo) < now
                return (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between gap-4 rounded-2xl border bg-card p-4 shadow-2xs"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-sm font-bold">{item.title}</h3>
                            {isExpired ? (
                              <Badge variant="destructive" className="text-[10px]">
                                منقضی
                              </Badge>
                            ) : item.isActive ? (
                              <Badge className="bg-emerald-600/15 text-[10px] text-emerald-700 hover:bg-emerald-600/20">
                                فعال
                              </Badge>
                            ) : (
                              <Badge variant="secondary" className="text-[10px]">
                                غیرفعال
                              </Badge>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopyCode(item.code)}
                            className="mt-1.5 inline-flex items-center gap-1.5 rounded-md border bg-muted/50 px-2 py-0.5 font-mono text-xs font-bold text-primary hover:bg-muted"
                          >
                            {item.code}
                            <Copy className="size-3" />
                          </button>
                        </div>

                        <div className="text-left">
                          <div className="text-base font-black text-primary">
                            {item.type === "PERCENT"
                              ? `${item.value.toLocaleString("fa-IR")}٪`
                              : `${item.value.toLocaleString("fa-IR")} تومان`}
                          </div>
                          {item.maxDiscountAmount ? (
                            <div className="text-[11px] text-muted-foreground">
                              سقف: {item.maxDiscountAmount.toLocaleString("fa-IR")} تومان
                            </div>
                          ) : null}
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5 text-[11px] text-muted-foreground">
                        <span className="inline-flex items-center gap-1 rounded-md bg-muted/40 px-2 py-1">
                          <Calendar className="size-3" />
                          {formatJalali(new Date(item.validFrom))} تا{" "}
                          {formatJalali(new Date(item.validTo))}
                        </span>
                        <span className="rounded-md bg-muted/40 px-2 py-1">
                          استفاده: {item.usedCount.toLocaleString("fa-IR")}
                          {item.maxUsageCount
                            ? ` / ${item.maxUsageCount.toLocaleString("fa-IR")}`
                            : " (نامحدود)"}
                        </span>
                        <span className="rounded-md bg-muted/40 px-2 py-1">
                          سرویس‌ها:{" "}
                          {item.serviceIds.length + item.subServiceIds.length === 0
                            ? "همه"
                            : `${(item.serviceIds.length + item.subServiceIds.length).toLocaleString("fa-IR")} مورد`}
                        </span>
                        <span className="rounded-md bg-muted/40 px-2 py-1">
                          مراجعین:{" "}
                          {item.clientCount === 0
                            ? "همه"
                            : `${item.clientCount.toLocaleString("fa-IR")} نفر`}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-t pt-3">
                      <Switch
                        checked={item.isActive}
                        onCheckedChange={(v) =>
                          startTransition(async () => {
                            await toggleDiscountCodeStatusAction(item.id, Boolean(v))
                          })
                        }
                      />

                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-8"
                          onClick={() => {
                            setEditingDiscount(item)
                            setDiscountDialogOpen(true)
                          }}
                        >
                          <Pencil className="size-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-8 text-destructive hover:bg-destructive/10"
                          onClick={() =>
                            startTransition(async () => {
                              const res = await deleteDiscountCodeAction(item.id)
                              if (res.success) {
                                toastManager.add({
                                  type: "success",
                                  title: "کد تخفیف حذف شد",
                                })
                              }
                            })
                          }
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </TabsContent>

        {/* تب ۲: لیست قوانین کش‌بک */}
        <TabsContent value="cashback" className="mt-4">
          {cashbackRules.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed bg-card py-14 text-center">
              <Coins className="mb-3 size-10 text-muted-foreground/40" />
              <p className="text-sm font-bold">هنوز قانون کش‌بکی تعریف نشده است</p>
              <p className="mt-1 text-xs text-muted-foreground">
                با ساخت کش‌بک، پس از تسویه کامل فاکتور درصد یا مبلغ ثابتی به کیف پول مراجع واریز می‌شود.
              </p>
              <Button
                type="button"
                className="mt-4 gap-1.5"
                onClick={() => {
                  setEditingCashback(null)
                  setCashbackDialogOpen(true)
                }}
              >
                <Plus className="size-4" />
                ساخت کش‌بک
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {cashbackRules.map((item) => {
                const now = new Date()
                const isExpired = new Date(item.validTo) < now
                return (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between gap-4 rounded-2xl border bg-card p-4 shadow-2xs"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-sm font-bold">{item.title}</h3>
                            {isExpired ? (
                              <Badge variant="destructive" className="text-[10px]">
                                منقضی
                              </Badge>
                            ) : item.isActive ? (
                              <Badge className="bg-emerald-600/15 text-[10px] text-emerald-700 hover:bg-emerald-600/20">
                                فعال
                              </Badge>
                            ) : (
                              <Badge variant="secondary" className="text-[10px]">
                                غیرفعال
                              </Badge>
                            )}
                          </div>
                          {item.description ? (
                            <p className="mt-1 text-xs text-muted-foreground">
                              {item.description}
                            </p>
                          ) : null}
                        </div>

                        <div className="text-left">
                          <div className="text-base font-black text-emerald-600">
                            {item.type === "PERCENT"
                              ? `${item.value.toLocaleString("fa-IR")}٪`
                              : `${item.value.toLocaleString("fa-IR")} تومان`}
                          </div>
                          {item.maxCashbackAmount ? (
                            <div className="text-[11px] text-muted-foreground">
                              سقف: {item.maxCashbackAmount.toLocaleString("fa-IR")} تومان
                            </div>
                          ) : null}
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5 text-[11px] text-muted-foreground">
                        <span className="inline-flex items-center gap-1 rounded-md bg-muted/40 px-2 py-1">
                          <Calendar className="size-3" />
                          {formatJalali(new Date(item.validFrom))} تا{" "}
                          {formatJalali(new Date(item.validTo))}
                        </span>
                        <span className="rounded-md bg-muted/40 px-2 py-1">
                          مشمول:{" "}
                          {item.serviceIds.length + item.subServiceIds.length === 0
                            ? "همه سرویس‌ها"
                            : [...item.serviceTitles, ...item.subServiceTitles].join("، ")}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-t pt-3">
                      <Switch
                        checked={item.isActive}
                        onCheckedChange={(v) =>
                          startTransition(async () => {
                            await toggleCashbackRuleStatusAction(item.id, Boolean(v))
                          })
                        }
                      />

                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-8"
                          onClick={() => {
                            setEditingCashback(item)
                            setCashbackDialogOpen(true)
                          }}
                        >
                          <Pencil className="size-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-8 text-destructive hover:bg-destructive/10"
                          onClick={() =>
                            startTransition(async () => {
                              const res = await deleteCashbackRuleAction(item.id)
                              if (res.success) {
                                toastManager.add({
                                  type: "success",
                                  title: "قانون کش‌بک حذف شد",
                                })
                              }
                            })
                          }
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>

      <DiscountFormDialog
        open={discountDialogOpen}
        onOpenChange={setDiscountDialogOpen}
        editingItem={editingDiscount}
        services={services}
        clients={clients}
        staffs={staffs}
      />

      <CashbackFormDialog
        open={cashbackDialogOpen}
        onOpenChange={setCashbackDialogOpen}
        editingItem={editingCashback}
        services={services}
      />
    </div>
  )
}
