"use client"

import { useState, useTransition, useEffect } from "react"
import { X } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import { DatePicker } from "@/components/ui/date-picker"
import { PriceInput } from "@/components/ui/price-input"
import {
  Field,
  FieldGroup,
  FieldLabel,
  FieldDescription,
} from "@/components/ui/field"
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  ResponsiveDialogDescription,
  ResponsiveDialogPanel,
  ResponsiveDialogFooter,
  ResponsiveDialogDesktopOnly,
} from "@/components/ui/responsive-dialog"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { toastManager } from "@/components/ui/toast"
import { saveCashbackRuleAction } from "@/app/clinic-dashboard/(dashboard)/discounts/actions"

export interface CashbackRuleItem {
  id: string
  title: string
  description: string
  type: "PERCENT" | "FIXED_AMOUNT"
  value: number
  maxCashbackAmount: number | null
  validFrom: string
  validTo: string
  allowWithDiscountCode: boolean
  isActive: boolean
  serviceIds: string[]
  subServiceIds: string[]
  serviceTitles: string[]
  subServiceTitles: string[]
}

interface ServiceOption {
  id: string
  title: string
  subServices: { id: string; title: string; price: number }[]
}

interface CashbackFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  editingItem: CashbackRuleItem | null
  services: ServiceOption[]
}

export function CashbackFormDialog({
  open,
  onOpenChange,
  editingItem,
  services,
}: CashbackFormDialogProps) {
  const [isPending, startTransition] = useTransition()

  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [type, setType] = useState<"PERCENT" | "FIXED_AMOUNT">("PERCENT")
  const [value, setValue] = useState<number>(5)
  const [maxCashbackAmount, setMaxCashbackAmount] = useState<number>(0)
  const [validFrom, setValidFrom] = useState<Date | null>(new Date())
  const [validTo, setValidTo] = useState<Date | null>(null)
  const [serviceIds, setServiceIds] = useState<string[]>([])
  const [subServiceIds, setSubServiceIds] = useState<string[]>([])
  const [allowWithDiscountCode, setAllowWithDiscountCode] = useState(false)

  useEffect(() => {
    if (!open) return
    if (editingItem) {
      setTitle(editingItem.title)
      setDescription(editingItem.description)
      setType(editingItem.type)
      setValue(editingItem.value)
      setMaxCashbackAmount(editingItem.maxCashbackAmount ?? 0)
      setValidFrom(new Date(editingItem.validFrom))
      setValidTo(new Date(editingItem.validTo))
      setServiceIds(editingItem.serviceIds)
      setSubServiceIds(editingItem.subServiceIds)
      setAllowWithDiscountCode(editingItem.allowWithDiscountCode)
    } else {
      const nextMonth = new Date()
      nextMonth.setMonth(nextMonth.getMonth() + 1)
      setTitle("")
      setDescription("")
      setType("PERCENT")
      setValue(5)
      setMaxCashbackAmount(0)
      setValidFrom(new Date())
      setValidTo(nextMonth)
      setServiceIds([])
      setSubServiceIds([])
      setAllowWithDiscountCode(false)
    }
  }, [open, editingItem])

  const serviceOptions = services.map((s) => ({ value: s.id, label: s.title }))
  const subServiceOptions = services.flatMap((s) =>
    s.subServices.map((sub) => ({
      value: sub.id,
      label: `${s.title} — ${sub.title}`,
    }))
  )

  function addUnique(list: string[], setter: (v: string[]) => void, val: string) {
    if (!val || list.includes(val)) return
    setter([...list, val])
  }

  function handleSubmit() {
    if (!title.trim()) {
      toastManager.add({
        type: "error",
        title: "عنوان الزامی است",
        description: "لطفاً یک عنوان برای قانون کش‌بک وارد کنید.",
      })
      return
    }
    if (!validFrom || !validTo) {
      toastManager.add({
        type: "error",
        title: "بازه زمانی ناقص است",
        description: "تاریخ شروع و پایان فعال بودن کش‌بک الزامی است.",
      })
      return
    }

    startTransition(async () => {
      const res = await saveCashbackRuleAction({
        id: editingItem?.id,
        title,
        description,
        type,
        value,
        maxCashbackAmount: maxCashbackAmount > 0 ? maxCashbackAmount : null,
        validFrom: validFrom.toISOString(),
        validTo: validTo.toISOString(),
        allowWithDiscountCode,
        isActive: editingItem?.isActive ?? true,
        serviceIds,
        subServiceIds,
      })

      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا در ذخیره کش‌بک",
          description: res.error,
        })
        return
      }

      toastManager.add({
        type: "success",
        title: editingItem ? "قانون کش‌بک ویرایش شد" : "قانون کش‌بک ایجاد شد",
        description: "پس از تسویه کامل فاکتور، مبلغ کش‌بک به کیف پول مراجع واریز می‌شود.",
      })
      onOpenChange(false)
    })
  }

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange} drawerPosition="bottom">
      <ResponsiveDialogContent dir="rtl" className="text-right sm:max-w-2xl">
        <ResponsiveDialogHeader className="text-right">
          <ResponsiveDialogTitle className="text-right">
            {editingItem ? "ویرایش قانون کش‌بک" : "ساخت کش‌بک جدید"}
          </ResponsiveDialogTitle>
          <ResponsiveDialogDescription className="sr-only">
            پاداش بازگشت وجه پس از تسویه کامل فاکتور در کیف پول مراجع ذخیره می‌شود.
          </ResponsiveDialogDescription>
        </ResponsiveDialogHeader>

        <ResponsiveDialogPanel className="no-scrollbar max-h-[70vh] overflow-y-auto px-1 text-right">
          <FieldGroup>
            <Field>
              <FieldLabel>عنوان کش‌بک *</FieldLabel>
              <Input
                placeholder="مثلاً کش‌بک ۵ درصدی لیزر"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </Field>

            <Field>
              <FieldLabel>توضیحات</FieldLabel>
              <Textarea
                rows={2}
                placeholder="توضیحات داخلی (اختیاری)"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </Field>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel>تاریخ شروع فعال بودن *</FieldLabel>
                <DatePicker
                  calendarType="shamsi"
                  value={validFrom}
                  onValueChange={setValidFrom}
                />
              </Field>
              <Field>
                <FieldLabel>تاریخ پایان فعال بودن *</FieldLabel>
                <DatePicker
                  calendarType="shamsi"
                  value={validTo}
                  onValueChange={setValidTo}
                />
              </Field>
            </div>

            <Field>
              <FieldLabel>نوع محاسبه کش‌بک</FieldLabel>
              <div className="inline-grid w-full max-w-xs grid-cols-2 gap-1 rounded-xl border bg-muted/40 p-1">
                <button
                  type="button"
                  onClick={() => setType("PERCENT")}
                  className={`rounded-lg py-2 text-xs font-bold transition-all ${
                    type === "PERCENT"
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  درصدی
                </button>
                <button
                  type="button"
                  onClick={() => setType("FIXED_AMOUNT")}
                  className={`rounded-lg py-2 text-xs font-bold transition-all ${
                    type === "FIXED_AMOUNT"
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  مبلغ ثابت
                </button>
              </div>
            </Field>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel>
                  {type === "PERCENT" ? "درصد کش‌بک (%) *" : "مبلغ ثابت کش‌بک (تومان) *"}
                </FieldLabel>
                {type === "PERCENT" ? (
                  <Input
                    type="number"
                    min={1}
                    max={100}
                    value={value}
                    onChange={(e) => setValue(Number(e.target.value) || 0)}
                  />
                ) : (
                  <PriceInput
                    locale="fa-IR"
                    value={value}
                    onValueChange={(v) => setValue(v || 0)}
                  />
                )}
              </Field>

              <Field>
                <FieldLabel>سقف مبلغ کش‌بک (تومان)</FieldLabel>
                <PriceInput
                  locale="fa-IR"
                  value={maxCashbackAmount}
                  onValueChange={(v) => setMaxCashbackAmount(v || 0)}
                />
                <FieldDescription className="text-[11px]">
                  ۰ به معنای بدون سقف است.
                </FieldDescription>
              </Field>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel>سرویس‌های مشمول</FieldLabel>
                <SearchableSelect
                  options={serviceOptions}
                  value=""
                  placeholder="خالی = همه سرویس‌ها"
                  onValueChange={(v) => addUnique(serviceIds, setServiceIds, v)}
                />
                {serviceIds.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {serviceIds.map((id) => (
                      <Badge key={id} variant="secondary" className="gap-1">
                        {serviceOptions.find((o) => o.value === id)?.label}
                        <button
                          type="button"
                          onClick={() =>
                            setServiceIds(serviceIds.filter((x) => x !== id))
                          }
                        >
                          <X className="size-3" />
                        </button>
                      </Badge>
                    ))}
                  </div>
                )}
              </Field>

              <Field>
                <FieldLabel>زیرسرویس‌های مشمول</FieldLabel>
                <SearchableSelect
                  options={subServiceOptions}
                  value=""
                  placeholder="خالی = همه زیرسرویس‌ها"
                  onValueChange={(v) =>
                    addUnique(subServiceIds, setSubServiceIds, v)
                  }
                />
                {subServiceIds.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {subServiceIds.map((id) => (
                      <Badge key={id} variant="secondary" className="gap-1">
                        {subServiceOptions.find((o) => o.value === id)?.label}
                        <button
                          type="button"
                          onClick={() =>
                            setSubServiceIds(
                              subServiceIds.filter((x) => x !== id)
                            )
                          }
                        >
                          <X className="size-3" />
                        </button>
                      </Badge>
                    ))}
                  </div>
                )}
              </Field>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl border bg-muted/25 px-3.5 py-2.5">
              <div>
                <div className="text-xs font-bold">
                  اعمال همزمان با کد تخفیف
                </div>
                <div className="text-[11px] text-muted-foreground">
                  در صورت فعال بودن، حتی اگر روی فاکتور کد تخفیف اعمال شود این کش‌بک نیز واریز می‌شود.
                </div>
              </div>
              <Switch
                checked={allowWithDiscountCode}
                onCheckedChange={(v) => setAllowWithDiscountCode(Boolean(v))}
              />
            </div>
          </FieldGroup>
        </ResponsiveDialogPanel>

        <ResponsiveDialogFooter>
          <ResponsiveDialogDesktopOnly>
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => onOpenChange(false)}
            >
              انصراف
            </Button>
          </ResponsiveDialogDesktopOnly>
          <Button type="button" disabled={isPending} onClick={handleSubmit}>
            {isPending
              ? "در حال ذخیره..."
              : editingItem
                ? "ذخیره تغییرات"
                : "ساخت کش‌بک"}
          </Button>
        </ResponsiveDialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  )
}
