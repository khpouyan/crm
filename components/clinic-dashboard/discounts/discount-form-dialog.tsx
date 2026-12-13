"use client"

import { useState, useTransition, useEffect } from "react"
import { Shuffle, X } from "lucide-react"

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
import { saveDiscountCodeAction } from "@/app/clinic-dashboard/(dashboard)/discounts/actions"

export interface DiscountCodeItem {
  id: string
  code: string
  title: string
  description: string
  type: "PERCENT" | "FIXED_AMOUNT"
  value: number
  minDiscountAmount: number | null
  maxDiscountAmount: number | null
  validFrom: string
  validTo: string
  serviceDateFrom: string | null
  serviceDateTo: string | null
  minInvoiceAmount: number
  maxUsageCount: number | null
  maxUsagePerClient: number | null
  usedCount: number
  minServicePrice: number | null
  maxServicePrice: number | null
  minServiceCount: number | null
  maxServiceCount: number | null
  allowWithCashback: boolean
  sendSmsOnCreate: boolean
  isActive: boolean
  serviceIds: string[]
  subServiceIds: string[]
  clientIds: string[]
  staffIds: string[]
  serviceTitles: string[]
  subServiceTitles: string[]
  clientCount: number
  staffCount: number
}

interface ServiceOption {
  id: string
  title: string
  subServices: { id: string; title: string; price: number }[]
}

interface DiscountFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  editingItem: DiscountCodeItem | null
  services: ServiceOption[]
  clients: { id: string; label: string }[]
  staffs: { id: string; label: string }[]
}

function generateRandomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
  let result = "CLN-"
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length))
  }
  return result
}

export function DiscountFormDialog({
  open,
  onOpenChange,
  editingItem,
  services,
  clients,
  staffs,
}: DiscountFormDialogProps) {
  const [isPending, startTransition] = useTransition()

  const [title, setTitle] = useState("")
  const [code, setCode] = useState("")
  const [description, setDescription] = useState("")
  const [type, setType] = useState<"PERCENT" | "FIXED_AMOUNT">("PERCENT")
  const [value, setValue] = useState<number>(10)
  const [minDiscountAmount, setMinDiscountAmount] = useState<number>(0)
  const [maxDiscountAmount, setMaxDiscountAmount] = useState<number>(0)

  const [validFrom, setValidFrom] = useState<Date | null>(new Date())
  const [validTo, setValidTo] = useState<Date | null>(null)
  const [serviceDateFrom, setServiceDateFrom] = useState<Date | null>(null)
  const [serviceDateTo, setServiceDateTo] = useState<Date | null>(null)

  const [minInvoiceAmount, setMinInvoiceAmount] = useState<number>(0)
  const [maxUsageCount, setMaxUsageCount] = useState<string>("")
  const [maxUsagePerClient, setMaxUsagePerClient] = useState<string>("1")
  const [minServicePrice, setMinServicePrice] = useState<number>(0)
  const [maxServicePrice, setMaxServicePrice] = useState<number>(0)
  const [minServiceCount, setMinServiceCount] = useState<string>("")
  const [maxServiceCount, setMaxServiceCount] = useState<string>("")

  const [serviceIds, setServiceIds] = useState<string[]>([])
  const [subServiceIds, setSubServiceIds] = useState<string[]>([])
  const [clientIds, setClientIds] = useState<string[]>([])
  const [staffIds, setStaffIds] = useState<string[]>([])

  const [allowWithCashback, setAllowWithCashback] = useState(false)
  const [sendSmsOnCreate, setSendSmsOnCreate] = useState(false)

  useEffect(() => {
    if (!open) return
    if (editingItem) {
      setTitle(editingItem.title)
      setCode(editingItem.code)
      setDescription(editingItem.description)
      setType(editingItem.type)
      setValue(editingItem.value)
      setMinDiscountAmount(editingItem.minDiscountAmount ?? 0)
      setMaxDiscountAmount(editingItem.maxDiscountAmount ?? 0)
      setValidFrom(new Date(editingItem.validFrom))
      setValidTo(new Date(editingItem.validTo))
      setServiceDateFrom(
        editingItem.serviceDateFrom ? new Date(editingItem.serviceDateFrom) : null
      )
      setServiceDateTo(
        editingItem.serviceDateTo ? new Date(editingItem.serviceDateTo) : null
      )
      setMinInvoiceAmount(editingItem.minInvoiceAmount ?? 0)
      setMaxUsageCount(editingItem.maxUsageCount ? String(editingItem.maxUsageCount) : "")
      setMaxUsagePerClient(
        editingItem.maxUsagePerClient ? String(editingItem.maxUsagePerClient) : ""
      )
      setMinServicePrice(editingItem.minServicePrice ?? 0)
      setMaxServicePrice(editingItem.maxServicePrice ?? 0)
      setMinServiceCount(
        editingItem.minServiceCount ? String(editingItem.minServiceCount) : ""
      )
      setMaxServiceCount(
        editingItem.maxServiceCount ? String(editingItem.maxServiceCount) : ""
      )
      setServiceIds(editingItem.serviceIds)
      setSubServiceIds(editingItem.subServiceIds)
      setClientIds(editingItem.clientIds)
      setStaffIds(editingItem.staffIds)
      setAllowWithCashback(editingItem.allowWithCashback)
      setSendSmsOnCreate(editingItem.sendSmsOnCreate)
    } else {
      const nextMonth = new Date()
      nextMonth.setMonth(nextMonth.getMonth() + 1)
      setTitle("")
      setCode(generateRandomCode())
      setDescription("")
      setType("PERCENT")
      setValue(10)
      setMinDiscountAmount(0)
      setMaxDiscountAmount(0)
      setValidFrom(new Date())
      setValidTo(nextMonth)
      setServiceDateFrom(null)
      setServiceDateTo(null)
      setMinInvoiceAmount(0)
      setMaxUsageCount("")
      setMaxUsagePerClient("1")
      setMinServicePrice(0)
      setMaxServicePrice(0)
      setMinServiceCount("")
      setMaxServiceCount("")
      setServiceIds([])
      setSubServiceIds([])
      setClientIds([])
      setStaffIds([])
      setAllowWithCashback(false)
      setSendSmsOnCreate(false)
    }
  }, [open, editingItem])

  const serviceOptions = services.map((s) => ({ value: s.id, label: s.title }))
  const subServiceOptions = services.flatMap((s) =>
    s.subServices.map((sub) => ({
      value: sub.id,
      label: `${s.title} — ${sub.title}`,
    }))
  )
  const clientOptions = clients.map((c) => ({ value: c.id, label: c.label }))
  const staffOptions = staffs.map((s) => ({ value: s.id, label: s.label }))

  function addUnique(list: string[], setter: (v: string[]) => void, val: string) {
    if (!val || list.includes(val)) return
    setter([...list, val])
  }

  function handleSubmit() {
    if (!title.trim() || !code.trim()) {
      toastManager.add({
        type: "error",
        title: "اطلاعات ناقص است",
        description: "عنوان و کد تخفیف الزامی هستند.",
      })
      return
    }
    if (!validFrom || !validTo) {
      toastManager.add({
        type: "error",
        title: "بازه زمانی ناقص است",
        description: "تاریخ شروع و پایان اعتبار تخفیف الزامی است.",
      })
      return
    }

    startTransition(async () => {
      const res = await saveDiscountCodeAction({
        id: editingItem?.id,
        title,
        code,
        description,
        type,
        value,
        minDiscountAmount: minDiscountAmount > 0 ? minDiscountAmount : null,
        maxDiscountAmount: maxDiscountAmount > 0 ? maxDiscountAmount : null,
        validFrom: validFrom.toISOString(),
        validTo: validTo.toISOString(),
        serviceDateFrom: serviceDateFrom ? serviceDateFrom.toISOString() : null,
        serviceDateTo: serviceDateTo ? serviceDateTo.toISOString() : null,
        minInvoiceAmount,
        maxUsageCount: maxUsageCount ? Number(maxUsageCount) : null,
        maxUsagePerClient: maxUsagePerClient ? Number(maxUsagePerClient) : null,
        minServicePrice: minServicePrice > 0 ? minServicePrice : null,
        maxServicePrice: maxServicePrice > 0 ? maxServicePrice : null,
        minServiceCount: minServiceCount ? Number(minServiceCount) : null,
        maxServiceCount: maxServiceCount ? Number(maxServiceCount) : null,
        allowWithCashback,
        sendSmsOnCreate,
        isActive: editingItem?.isActive ?? true,
        serviceIds,
        subServiceIds,
        clientIds,
        staffIds,
      })

      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا در ذخیره کد تخفیف",
          description: res.error,
        })
        return
      }

      toastManager.add({
        type: "success",
        title: editingItem ? "کد تخفیف ویرایش شد" : "کد تخفیف ایجاد شد",
        description: `کد ${code} با موفقیت ذخیره شد.`,
      })
      onOpenChange(false)
    })
  }

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange} drawerPosition="bottom">
      <ResponsiveDialogContent dir="rtl" className="text-right sm:max-w-3xl">
        <ResponsiveDialogHeader className="text-right">
          <ResponsiveDialogTitle className="text-right">
            {editingItem ? "ویرایش کد تخفیف" : "ایجاد کد تخفیف جدید"}
          </ResponsiveDialogTitle>
          <ResponsiveDialogDescription className="sr-only">
            شرایط، محدودیت‌ها و مخاطبان کد تخفیف را مشخص کنید.
          </ResponsiveDialogDescription>
        </ResponsiveDialogHeader>

        <ResponsiveDialogPanel className="no-scrollbar max-h-[70vh] overflow-y-auto px-1 text-right">
          <div className="space-y-4">
            {/* کارت ۱: اطلاعات پایه */}
            <div className="space-y-4 rounded-2xl border bg-card p-4">
              <div>
                <h4 className="flex items-center gap-2 text-sm font-bold">
                  <span className="size-2 rounded-full bg-primary" />
                  اطلاعات پایه
                </h4>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  نام، کد و توضیح کوتاه تخفیف برای نمایش در لیست و گزارش‌ها.
                </p>
              </div>
              <FieldGroup>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field>
                    <FieldLabel>عنوان *</FieldLabel>
                    <Input
                      placeholder="مثلاً تخفیف افتتاحیه یا جشنواره پاییزی"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                    />
                  </Field>
                  <Field>
                    <FieldLabel>کد تخفیف *</FieldLabel>
                    <div className="flex gap-2">
                      <Input
                        dir="ltr"
                        className="font-mono uppercase"
                        placeholder="CLN-OFF20"
                        value={code}
                        onChange={(e) => setCode(e.target.value.toUpperCase())}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        title="تولید کد تصادفی"
                        onClick={() => setCode(generateRandomCode())}
                      >
                        <Shuffle className="size-4" />
                      </Button>
                    </div>
                  </Field>
                </div>
                <Field>
                  <FieldLabel>توضیحات</FieldLabel>
                  <Textarea
                    rows={2}
                    placeholder="در صورت نیاز شرایط یا هدف این تخفیف را برای استفاده داخلی بنویسید."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </Field>
              </FieldGroup>
            </div>

            {/* کارت ۲: نوع و مبالغ تخفیف */}
            <div className="space-y-4 rounded-2xl border bg-card p-4">
              <div>
                <h4 className="flex items-center gap-2 text-sm font-bold">
                  <span className="size-2 rounded-full bg-primary" />
                  نوع تخفیف
                </h4>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  مشخص کنید تخفیف به‌صورت درصدی اعمال شود یا مبلغ ثابت.
                </p>
              </div>
              <FieldGroup>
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

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <Field>
                    <FieldLabel>
                      {type === "PERCENT" ? "درصد تخفیف (%) *" : "مبلغ ثابت تخفیف (تومان) *"}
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
                    <FieldLabel>حداقل مبلغ تخفیف (تومان)</FieldLabel>
                    <PriceInput
                      locale="fa-IR"
                      value={minDiscountAmount}
                      onValueChange={(v) => setMinDiscountAmount(v || 0)}
                    />
                  </Field>

                  <Field>
                    <FieldLabel>سقف عددی / حداکثر تخفیف (تومان)</FieldLabel>
                    <PriceInput
                      locale="fa-IR"
                      value={maxDiscountAmount}
                      onValueChange={(v) => setMaxDiscountAmount(v || 0)}
                    />
                    <FieldDescription className="text-[11px]">
                      حداکثر مبلغی که از فاکتور کم می‌شود (۰ = نامحدود).
                    </FieldDescription>
                  </Field>
                </div>
              </FieldGroup>
            </div>

            {/* کارت ۳: بازه‌های زمانی */}
            <div className="space-y-4 rounded-2xl border bg-card p-4">
              <div>
                <h4 className="flex items-center gap-2 text-sm font-bold">
                  <span className="size-2 rounded-full bg-primary" />
                  بازه‌های زمانی
                </h4>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  بازه اعتبار خود تخفیف (الزامی) و بازه تاریخ سرویس‌های مشمول (اختیاری).
                </p>
              </div>
              <FieldGroup>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field>
                    <FieldLabel>شروع اعتبار تخفیف *</FieldLabel>
                    <DatePicker
                      calendarType="shamsi"
                      value={validFrom}
                      onValueChange={setValidFrom}
                    />
                  </Field>
                  <Field>
                    <FieldLabel>پایان اعتبار تخفیف *</FieldLabel>
                    <DatePicker
                      calendarType="shamsi"
                      value={validTo}
                      onValueChange={setValidTo}
                    />
                  </Field>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field>
                    <FieldLabel>از تاریخ سرویس (اختیاری)</FieldLabel>
                    <DatePicker
                      calendarType="shamsi"
                      value={serviceDateFrom}
                      onValueChange={setServiceDateFrom}
                    />
                  </Field>
                  <Field>
                    <FieldLabel>تا تاریخ سرویس (اختیاری)</FieldLabel>
                    <DatePicker
                      calendarType="shamsi"
                      value={serviceDateTo}
                      onValueChange={setServiceDateTo}
                    />
                  </Field>
                </div>
              </FieldGroup>
            </div>

            {/* کارت ۴: محدودیت‌ها */}
            <div className="space-y-4 rounded-2xl border bg-card p-4">
              <div>
                <h4 className="flex items-center gap-2 text-sm font-bold">
                  <span className="size-2 rounded-full bg-primary" />
                  محدودیت‌ها
                </h4>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  مرزهای استفاده از تخفیف مثل حداقل مبلغ فاکتور، تعداد دفعات و بازه قیمت سرویس.
                </p>
              </div>
              <FieldGroup>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <Field>
                    <FieldLabel>حداقل هزینه فاکتور (تومان)</FieldLabel>
                    <PriceInput
                      locale="fa-IR"
                      value={minInvoiceAmount}
                      onValueChange={(v) => setMinInvoiceAmount(v || 0)}
                    />
                  </Field>
                  <Field>
                    <FieldLabel>سقف کل دفعات استفاده</FieldLabel>
                    <Input
                      type="number"
                      min={0}
                      placeholder="نامحدود"
                      value={maxUsageCount}
                      onChange={(e) => setMaxUsageCount(e.target.value)}
                    />
                  </Field>
                  <Field>
                    <FieldLabel>سقف استفاده هر مراجع</FieldLabel>
                    <Input
                      type="number"
                      min={0}
                      placeholder="نامحدود"
                      value={maxUsagePerClient}
                      onChange={(e) => setMaxUsagePerClient(e.target.value)}
                    />
                  </Field>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field>
                    <FieldLabel>حداقل قیمت سرویس (تومان)</FieldLabel>
                    <PriceInput
                      locale="fa-IR"
                      value={minServicePrice}
                      onValueChange={(v) => setMinServicePrice(v || 0)}
                    />
                  </Field>
                  <Field>
                    <FieldLabel>حداکثر قیمت سرویس (تومان)</FieldLabel>
                    <PriceInput
                      locale="fa-IR"
                      value={maxServicePrice}
                      onValueChange={(v) => setMaxServicePrice(v || 0)}
                    />
                  </Field>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field>
                    <FieldLabel>حداقل تعداد سرویس</FieldLabel>
                    <Input
                      type="number"
                      min={0}
                      placeholder="اختیاری"
                      value={minServiceCount}
                      onChange={(e) => setMinServiceCount(e.target.value)}
                    />
                  </Field>
                  <Field>
                    <FieldLabel>حداکثر تعداد سرویس</FieldLabel>
                    <Input
                      type="number"
                      min={0}
                      placeholder="اختیاری"
                      value={maxServiceCount}
                      onChange={(e) => setMaxServiceCount(e.target.value)}
                    />
                  </Field>
                </div>
              </FieldGroup>
            </div>

            {/* کارت ۵: اختصاص‌ها */}
            <div className="space-y-4 rounded-2xl border bg-card p-4">
              <div>
                <h4 className="flex items-center gap-2 text-sm font-bold">
                  <span className="size-2 rounded-full bg-primary" />
                  اختصاص‌ها
                </h4>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  اگر هر بخش خالی بماند، تخفیف برای همه موارد آن بخش قابل استفاده است.
                </p>
              </div>
              <FieldGroup>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field>
                    <FieldLabel>سرویس‌ها</FieldLabel>
                    <SearchableSelect
                      options={serviceOptions}
                      value=""
                      placeholder="افزودن سرویس..."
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
                    <FieldLabel>زیرسرویس‌ها</FieldLabel>
                    <SearchableSelect
                      options={subServiceOptions}
                      value=""
                      placeholder="افزودن زیرسرویس..."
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

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field>
                    <FieldLabel>مراجعین (کاربران هدف)</FieldLabel>
                    <SearchableSelect
                      options={clientOptions}
                      value=""
                      placeholder="افزودن مراجع..."
                      onValueChange={(v) => addUnique(clientIds, setClientIds, v)}
                    />
                    {clientIds.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {clientIds.map((id) => (
                          <Badge key={id} variant="secondary" className="gap-1">
                            {clientOptions.find((o) => o.value === id)?.label}
                            <button
                              type="button"
                              onClick={() =>
                                setClientIds(clientIds.filter((x) => x !== id))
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
                    <FieldLabel>پرسنل سرویس</FieldLabel>
                    <SearchableSelect
                      options={staffOptions}
                      value=""
                      placeholder="افزودن پرسنل..."
                      onValueChange={(v) => addUnique(staffIds, setStaffIds, v)}
                    />
                    {staffIds.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {staffIds.map((id) => (
                          <Badge key={id} variant="secondary" className="gap-1">
                            {staffOptions.find((o) => o.value === id)?.label}
                            <button
                              type="button"
                              onClick={() =>
                                setStaffIds(staffIds.filter((x) => x !== id))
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
              </FieldGroup>
            </div>

            {/* کارت ۶: اعلان و تجمیع */}
            <div className="space-y-3 rounded-2xl border bg-card p-4">
              <h4 className="flex items-center gap-2 text-sm font-bold">
                <span className="size-2 rounded-full bg-primary" />
                اعلان و تنظیمات تکمیلی
              </h4>

              <div className="flex items-center justify-between gap-3 rounded-xl border bg-muted/25 px-3.5 py-2.5">
                <div>
                  <div className="text-xs font-bold">ارسال پیامک به کاربران منتخب</div>
                  <div className="text-[11px] text-muted-foreground">
                    فعلاً فقط ذخیره می‌شود و ارسال پیامک در نسخه بعدی فعال خواهد شد.
                  </div>
                </div>
                <Switch
                  checked={sendSmsOnCreate}
                  onCheckedChange={(v) => setSendSmsOnCreate(Boolean(v))}
                />
              </div>

              <div className="flex items-center justify-between gap-3 rounded-xl border bg-muted/25 px-3.5 py-2.5">
                <div>
                  <div className="text-xs font-bold">امکان استفاده همزمان با کش‌بک</div>
                  <div className="text-[11px] text-muted-foreground">
                    در صورت فعال بودن، استفاده از این کد مانع واریز کش‌بک فاکتور نمی‌شود.
                  </div>
                </div>
                <Switch
                  checked={allowWithCashback}
                  onCheckedChange={(v) => setAllowWithCashback(Boolean(v))}
                />
              </div>
            </div>
          </div>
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
                : "ایجاد تخفیف"}
          </Button>
        </ResponsiveDialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  )
}
