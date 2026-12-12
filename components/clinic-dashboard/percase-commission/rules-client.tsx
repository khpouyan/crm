// components/clinic-dashboard/percase-commission/rules-client.tsx
"use client";

import { useState, useMemo, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Plus,
  Trash2,
  Edit3,
  Search,
  SlidersHorizontal,
  FileBarChart2,
  Users,
  Stethoscope,
  UserPlus,
  Percent,
  CheckCircle2,
  XCircle,
  Save,
} from "lucide-react";
import { toastManager } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DatePicker } from "@/components/ui/date-picker";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogHeader,
  ResponsiveDialogFooter,
  ResponsiveDialogTitle,
  ResponsiveDialogDescription,
  ResponsiveDialogDesktopOnly,
  ResponsiveDialogPanel,
} from "@/components/ui/responsive-dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Switch } from "@/components/ui/switch";
import { normalizePersianDigits } from "@/lib/core/normalize-persian-digits";
import {
  formatJalaliShort,
  formatToman,
  getTodayDate,
} from "@/components/clinic-dashboard/accounting/accounting-shared";
import {
  upsertCommissionRuleAction,
  deleteCommissionRuleAction,
  saveCommissionDefaultSettingsAction,
  type CommissionDefaultSettings,
  type CommissionRole,
  type CalcType,
} from "@/app/clinic-dashboard/(dashboard)/percase-commission/actions";

interface StaffOption {
  value: string;
  label: string;
  phone?: string;
  jobTitle?: string;
  canBeTherapist?: boolean;
  canBeAssistant?: boolean;
  canBeReferrer?: boolean;
}

interface ServiceOption {
  id: string;
  title: string;
  subServices: { id: string; title: string }[];
}

interface RuleRow {
  id: string;
  clinicUserId: string;
  clinicUserName: string;
  role: string;
  serviceId: string | null;
  serviceTitle: string;
  subServiceId: string | null;
  subServiceTitle: string;
  calcType: string;
  value: number;
  baseType: string;
  deductPurchaseCost: boolean;
  removeProductCost: boolean;
  profitShare: boolean;
  deductDiscount: boolean;
  addExtraCharge: boolean;
  deductCreditFeeFromStaff: boolean;
  deductCreditFeeFromClinic: boolean;
  effectiveFrom: string | null;
  effectiveTo: string | null;
  isActive: boolean;
}

interface RulesClientProps {
  initialDefaultSettings: CommissionDefaultSettings;
  staffOptions: StaffOption[];
  services: ServiceOption[];
  rules: RuleRow[];
}

const ROLE_LABELS: Record<string, string> = {
  THERAPIST: "درمانگر",
  ASSISTANT: "دستیار درمان",
  REFERRER: "معرف (همکار)",
};

const CALC_TYPE_LABELS: Record<string, string> = {
  PERCENT: "درصدی",
  FIXED_AMOUNT: "مبلغ ثابت (پرکیس)",
};

export function RulesClient({
  initialDefaultSettings,
  staffOptions,
  services,
  rules,
}: RulesClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [reportFromDate, setReportFromDate] = useState<Date | null>(() =>
    getTodayDate()
  );
  const [reportToDate, setReportToDate] = useState<Date | null>(() =>
    getTodayDate()
  );
  const [defaultAddExtra, setDefaultAddExtra] = useState(
    initialDefaultSettings.addExtraCharge
  );
  const [defaultDeductDiscount, setDefaultDeductDiscount] = useState(
    initialDefaultSettings.deductDiscount
  );
  const [defaultDeductPurchase, setDefaultDeductPurchase] = useState(
    initialDefaultSettings.deductPurchaseCost
  );
  const [defaultRemoveProduct, setDefaultRemoveProduct] = useState(
    initialDefaultSettings.removeProductCost
  );
  const [defaultProfitShare, setDefaultProfitShare] = useState(
    initialDefaultSettings.profitShare
  );
  const [defaultDeductCreditFromStaff, setDefaultDeductCreditFromStaff] =
    useState(initialDefaultSettings.deductCreditFeeFromStaff);
  const [defaultDeductCreditFromClinic, setDefaultDeductCreditFromClinic] =
    useState(initialDefaultSettings.deductCreditFeeFromClinic);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedPersonFilter, setSelectedPersonFilter] = useState<string>("ALL");

  const [openDialog, setOpenDialog] = useState(false);
  const [dialogMode, setDialogMode] = useState<"create" | "edit">("create");
  const [editingId, setEditingId] = useState<string | null>(null);

  const [staffId, setStaffId] = useState<string>("NONE");
  const [role, setRole] = useState<CommissionRole>("THERAPIST");
  const [serviceId, setServiceId] = useState<string>("ALL");
  const [subServiceId, setSubServiceId] = useState<string>("ALL");
  const [calcType, setCalcType] = useState<CalcType>("PERCENT");
  const [value, setValue] = useState("");
  const [deductPurchaseCost, setDeductPurchaseCost] = useState(false);
  const [removeProductCost, setRemoveProductCost] = useState(false);
  const [profitShare, setProfitShare] = useState(false);
  const [deductDiscount, setDeductDiscount] = useState(false);
  const [addExtraCharge, setAddExtraCharge] = useState(false);
  const [deductCreditFeeFromStaff, setDeductCreditFeeFromStaff] =
    useState(false);
  const [deductCreditFeeFromClinic, setDeductCreditFeeFromClinic] =
    useState(false);
  const [effectiveFrom, setEffectiveFrom] = useState<Date | null>(null);
  const [effectiveTo, setEffectiveTo] = useState<Date | null>(null);
  const [isActive, setIsActive] = useState(true);

  const selectedStaff = useMemo(
    () => staffOptions.find((s) => s.value === staffId),
    [staffOptions, staffId]
  );

  const selectedService = useMemo(
    () => services.find((s) => s.id === serviceId),
    [services, serviceId]
  );

  const filteredSubServices = useMemo(
    () => selectedService?.subServices ?? [],
    [selectedService]
  );

  const rulesByStaff = useMemo(() => {
    const map = new Map<string, RuleRow[]>();
    for (const r of rules) {
      const list = map.get(r.clinicUserId) || [];
      list.push(r);
      map.set(r.clinicUserId, list);
    }
    return map;
  }, [rules]);

  const filteredStaff = useMemo(() => {
    const q = normalizePersianDigits(searchQuery).trim().toLowerCase();
    return staffOptions.filter((s) => {
      if (!q) return true;
      return (
        s.label.toLowerCase().includes(q) ||
        (s.phone && normalizePersianDigits(s.phone).includes(q)) ||
        (s.jobTitle && s.jobTitle.toLowerCase().includes(q))
      );
    });
  }, [staffOptions, searchQuery]);

  const displayedRules = useMemo(() => {
    return rules.filter((r) => {
      if (
        selectedPersonFilter !== "ALL" &&
        r.clinicUserId !== selectedPersonFilter
      ) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = normalizePersianDigits(searchQuery).trim().toLowerCase();
        return (
          r.clinicUserName.toLowerCase().includes(q) ||
          r.serviceTitle.toLowerCase().includes(q) ||
          r.subServiceTitle.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [rules, selectedPersonFilter, searchQuery]);

  function getCurrentDefaultSettings(): CommissionDefaultSettings {
    return {
      deductPurchaseCost: defaultDeductPurchase,
      removeProductCost: defaultRemoveProduct,
      profitShare: defaultProfitShare,
      deductDiscount: defaultDeductDiscount,
      addExtraCharge: defaultAddExtra,
      deductCreditFeeFromStaff: defaultDeductCreditFromStaff,
      deductCreditFeeFromClinic: defaultDeductCreditFromClinic,
    };
  }

  function handleSaveDefaults() {
    startTransition(async () => {
      const res = await saveCommissionDefaultSettingsAction(
        getCurrentDefaultSettings()
      );
      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا در ذخیره تنظیمات",
          description: res.error || "ذخیره تنظیمات پیش‌فرض انجام نشد.",
        });
        return;
      }
      toastManager.add({
        type: "success",
        title: "تنظیمات ذخیره شد",
        description: "تنظیمات پیش‌فرض گزارش کلی با موفقیت ذخیره شد.",
      });
      router.refresh();
    });
  }

  function openCreate(presetStaffId?: string) {
    setDialogMode("create");
    setEditingId(null);

    const targetStaffId = presetStaffId || "NONE";
    setStaffId(targetStaffId);

    const targetStaff = staffOptions.find((s) => s.value === targetStaffId);
    if (targetStaff) {
      if (targetStaff.canBeTherapist) setRole("THERAPIST");
      else if (targetStaff.canBeAssistant) setRole("ASSISTANT");
      else if (targetStaff.canBeReferrer) setRole("REFERRER");
      else setRole("THERAPIST");
    } else {
      setRole("THERAPIST");
    }

    setServiceId("ALL");
    setSubServiceId("ALL");
    setCalcType("PERCENT");
    setValue("");
    setDeductPurchaseCost(defaultDeductPurchase);
    setRemoveProductCost(defaultRemoveProduct);
    setProfitShare(defaultProfitShare);
    setDeductDiscount(defaultDeductDiscount);
    setAddExtraCharge(defaultAddExtra);
    setDeductCreditFeeFromStaff(defaultDeductCreditFromStaff);
    setDeductCreditFeeFromClinic(defaultDeductCreditFromClinic);
    setEffectiveFrom(null);
    setEffectiveTo(null);
    setIsActive(true);
    setOpenDialog(true);
  }

  function openEdit(rule: RuleRow) {
    setDialogMode("edit");
    setEditingId(rule.id);
    setStaffId(rule.clinicUserId);
    setRole(rule.role as CommissionRole);
    setServiceId(rule.serviceId || "ALL");
    setSubServiceId(rule.subServiceId || "ALL");
    setCalcType(rule.calcType as CalcType);
    setValue(String(rule.value));
    setDeductPurchaseCost(
      rule.deductPurchaseCost || rule.baseType === "AFTER_PURCHASE"
    );
    setRemoveProductCost(
      rule.removeProductCost || rule.baseType === "AFTER_SELL"
    );
    setProfitShare(rule.profitShare || rule.baseType === "PROFIT");
    setDeductDiscount(rule.deductDiscount);
    setAddExtraCharge(rule.addExtraCharge);
    setDeductCreditFeeFromStaff(rule.deductCreditFeeFromStaff);
    setDeductCreditFeeFromClinic(rule.deductCreditFeeFromClinic);
    setEffectiveFrom(rule.effectiveFrom ? new Date(rule.effectiveFrom) : null);
    setEffectiveTo(rule.effectiveTo ? new Date(rule.effectiveTo) : null);
    setIsActive(rule.isActive);
    setOpenDialog(true);
  }

  function handleStaffChange(nextStaffId: string | null) {
    const val = nextStaffId || "NONE";
    setStaffId(val);
    const staff = staffOptions.find((s) => s.value === val);
    if (staff) {
      if (role === "THERAPIST" && !staff.canBeTherapist) {
        if (staff.canBeAssistant) setRole("ASSISTANT");
        else if (staff.canBeReferrer) setRole("REFERRER");
      } else if (role === "ASSISTANT" && !staff.canBeAssistant) {
        if (staff.canBeTherapist) setRole("THERAPIST");
        else if (staff.canBeReferrer) setRole("REFERRER");
      } else if (role === "REFERRER" && !staff.canBeReferrer) {
        if (staff.canBeTherapist) setRole("THERAPIST");
        else if (staff.canBeAssistant) setRole("ASSISTANT");
      }
    }
  }

  function handleBuildReport() {
    startTransition(async () => {
      const res = await saveCommissionDefaultSettingsAction(
        getCurrentDefaultSettings()
      );
      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا در ذخیره تنظیمات",
          description: res.error || "ذخیره تنظیمات پیش‌فرض انجام نشد.",
        });
        return;
      }

      const params = new URLSearchParams();
      if (reportFromDate) {
        params.set("from", reportFromDate.toISOString());
      }
      if (reportToDate) {
        params.set("to", reportToDate.toISOString());
      }
      router.push(
        `/clinic-dashboard/percase-commission/transactions?${params.toString()}`
      );
    });
  }

  function handleSubmit(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!staffId || staffId === "NONE") {
      toastManager.add({
        type: "error",
        title: "خطا در اعتبارسنجی",
        description: "انتخاب پرسنل الزامی است.",
      });
      return;
    }

    const cleanVal = normalizePersianDigits(value).replace(/[^\d.]/g, "");
    const numValue = parseFloat(cleanVal);
    if (!Number.isFinite(numValue) || numValue < 0) {
      toastManager.add({
        type: "error",
        title: "خطا در اعتبارسنجی",
        description: "مقدار معتبر وارد کنید.",
      });
      return;
    }
    if (calcType === "PERCENT" && numValue > 100) {
      toastManager.add({
        type: "error",
        title: "خطا در اعتبارسنجی",
        description: "درصد نمی‌تواند بیشتر از ۱۰۰ باشد.",
      });
      return;
    }

    if (effectiveFrom && effectiveTo && effectiveFrom > effectiveTo) {
      toastManager.add({
        type: "error",
        title: "خطا در اعتبارسنجی",
        description: "تاریخ شروع نمی‌تواند بزرگ‌تر از تاریخ پایان باشد.",
      });
      return;
    }

    startTransition(async () => {
      const res = await upsertCommissionRuleAction({
        id: editingId || undefined,
        clinicUserId: staffId,
        role,
        serviceId: serviceId !== "ALL" ? serviceId : null,
        subServiceId:
          serviceId !== "ALL" && subServiceId !== "ALL" ? subServiceId : null,
        calcType,
        value: numValue,
        baseType: "GROSS",
        deductPurchaseCost,
        removeProductCost,
        profitShare,
        deductDiscount,
        addExtraCharge,
        deductCreditFeeFromStaff,
        deductCreditFeeFromClinic,
        effectiveFrom: effectiveFrom?.toISOString() || null,
        effectiveTo: effectiveTo?.toISOString() || null,
        isActive,
      });

      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا در ذخیره قانون",
          description: res.error || "ذخیره قانون انجام نشد.",
        });
        return;
      }

      toastManager.add({
        type: "success",
        title: dialogMode === "create" ? "قانون ثبت شد" : "قانون به‌روزرسانی شد",
        description:
          dialogMode === "create"
            ? "قانون سهم با موفقیت ثبت شد."
            : "تغییرات قانون سهم با موفقیت ذخیره شد.",
      });
      setOpenDialog(false);
      router.refresh();
    });
  }

  function handleDelete(id: string) {
    if (!confirm("آیا از حذف این قانون اطمینان دارید؟")) return;
    startTransition(async () => {
      const res = await deleteCommissionRuleAction(id);
      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا در حذف قانون",
          description: res.error || "حذف قانون انجام نشد.",
        });
        return;
      }
      toastManager.add({
        type: "success",
        title: "قانون حذف شد",
        description: "قانون سهم با موفقیت حذف شد.",
      });
      router.refresh();
    });
  }

  const parsedPercentForClinicPreview = useMemo(() => {
    const clean = normalizePersianDigits(value).replace(/[^\d.]/g, "");
    const num = parseFloat(clean);
    return Number.isFinite(num) ? Math.max(0, Math.min(100, num)) : 0;
  }, [value]);

  const staffSelectItems = useMemo(
    () => [
      { value: "NONE", label: "انتخاب پرسنل..." },
      ...staffOptions.map((s) => ({ value: s.value, label: s.label })),
    ],
    [staffOptions]
  );

  const serviceSelectItems = useMemo(
    () => [
      { value: "ALL", label: "همه خدمات" },
      ...services.map((s) => ({ value: s.id, label: s.title })),
    ],
    [services]
  );

  const subServiceSelectItems = useMemo(
    () => [
      { value: "ALL", label: "همه زیرخدمات" },
      ...filteredSubServices.map((ss) => ({ value: ss.id, label: ss.title })),
    ],
    [filteredSubServices]
  );

  return (
    <div className="space-y-6" dir="rtl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold">
            کمیسیون و پرکیس — تنظیم قوانین سهم
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            مدیریت قوانین سهم درمانگر، دستیار درمان و معرف روی خدمات و زیرخدمات
            کلینیک
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            nativeButton={false}
            render={
              <Link href="/clinic-dashboard/percase-commission/transactions" />
            }
          >
            <FileBarChart2 className="ml-1.5 size-4" />
            گزارش تراکنش‌ها
          </Button>
          <Button type="button" onClick={() => openCreate()}>
            <Plus className="ml-1.5 size-4" />
            افزودن تعریف سهم
          </Button>
        </div>
      </div>

      <div className="space-y-4 rounded-xl border bg-card p-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 text-sm font-bold">
              <SlidersHorizontal className="size-4 text-primary" />
              <span>تنظیمات پیش‌فرض گزارش کلی و قانون جدید:</span>
            </div>
            <Badge variant="secondary" className="gap-1 text-xs">
              بر اساس قیمت نهایی خدمات
            </Badge>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-sky-500/30 bg-sky-500/5 px-2.5 py-1.5">
              <Checkbox
                checked={defaultDeductPurchase}
                onCheckedChange={(v) => setDefaultDeductPurchase(Boolean(v))}
              />
              <span className="text-sky-700 dark:text-sky-300">
                کسر قیمت خرید کالا
              </span>
            </label>
            <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-purple-500/30 bg-purple-500/5 px-2.5 py-1.5">
              <Checkbox
                checked={defaultRemoveProduct}
                onCheckedChange={(v) => setDefaultRemoveProduct(Boolean(v))}
              />
              <span className="text-purple-700 dark:text-purple-300">
                کسر قیمت فروش کالا
              </span>
            </label>
            <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/5 px-2.5 py-1.5">
              <Checkbox
                checked={defaultDeductDiscount}
                onCheckedChange={(v) => setDefaultDeductDiscount(Boolean(v))}
              />
              <span className="text-rose-700 dark:text-rose-300">
                کسر تخفیف
              </span>
            </label>
            <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/5 px-2.5 py-1.5">
              <Checkbox
                checked={defaultAddExtra}
                onCheckedChange={(v) => setDefaultAddExtra(Boolean(v))}
              />
              <span className="text-emerald-700 dark:text-emerald-300">
                کسر اضافه پرداخت
              </span>
            </label>
            <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/5 px-2.5 py-1.5">
              <Checkbox
                checked={defaultProfitShare}
                onCheckedChange={(v) => setDefaultProfitShare(Boolean(v))}
              />
              <span className="text-amber-700 dark:text-amber-300">
                مشارکت در سود فروش کالا
              </span>
            </label>
            <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-orange-500/30 bg-orange-500/5 px-2.5 py-1.5">
              <Checkbox
                checked={defaultDeductCreditFromStaff}
                onCheckedChange={(v) =>
                  setDefaultDeductCreditFromStaff(Boolean(v))
                }
              />
              <span className="text-orange-700 dark:text-orange-300">
                کسر کارمزد اعتباری از سهم پرسنل
              </span>
            </label>
            <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-indigo-500/30 bg-indigo-500/5 px-2.5 py-1.5">
              <Checkbox
                checked={defaultDeductCreditFromClinic}
                onCheckedChange={(v) =>
                  setDefaultDeductCreditFromClinic(Boolean(v))
                }
              />
              <span className="text-indigo-700 dark:text-indigo-300">
                کسر کارمزد اعتباری از سهم کلینیک
              </span>
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-3">
          <Field>
            <FieldLabel className="text-xs">از تاریخ *</FieldLabel>
            <DatePicker
              calendarType="shamsi"
              value={reportFromDate}
              onValueChange={setReportFromDate}
            />
          </Field>
          <Field>
            <FieldLabel className="text-xs">تا تاریخ *</FieldLabel>
            <DatePicker
              calendarType="shamsi"
              value={reportToDate}
              onValueChange={setReportToDate}
            />
          </Field>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={handleSaveDefaults}
              className="w-full sm:w-auto"
            >
              <Save className="ml-1.5 size-4" />
              ذخیره تنظیمات
            </Button>
            <Button
              type="button"
              disabled={isPending}
              onClick={handleBuildReport}
              className="w-full sm:w-auto"
            >
              <FileBarChart2 className="ml-1.5 size-4" />
              ساخت گزارش
            </Button>
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold">لیست اشخاص کلینیک</h2>
            <p className="text-xs text-muted-foreground">
              برای فیلتر قوانین یک شخص یا افزودن سهم جدید روی ردیف موردنظر کلیک
              کنید
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="جستجوی نام یا موبایل..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="ps-9"
            />
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border bg-card shadow-2xs">
          <Table>
            <TableHeader>
              <TableRow className="whitespace-nowrap bg-muted/50 text-xs">
                <TableHead className="text-right">ردیف</TableHead>
                <TableHead className="text-right">نام و نام خانوادگی</TableHead>
                <TableHead className="text-right">موبایل</TableHead>
                <TableHead className="text-right">نقش‌های مجاز</TableHead>
                <TableHead className="text-right">تعداد قوانین</TableHead>
                <TableHead className="text-right">عملیات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredStaff.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="py-8 text-center text-xs text-muted-foreground"
                  >
                    شخصی یافت نشد
                  </TableCell>
                </TableRow>
              ) : (
                filteredStaff.map((staff, idx) => {
                  const staffRules = rulesByStaff.get(staff.value) || [];
                  const isSelected = selectedPersonFilter === staff.value;
                  return (
                    <TableRow
                      key={staff.value}
                      onClick={() =>
                        setSelectedPersonFilter((prev) =>
                          prev === staff.value ? "ALL" : staff.value
                        )
                      }
                      className={`cursor-pointer whitespace-nowrap text-xs transition-colors hover:bg-primary/5 ${
                        isSelected ? "bg-primary/10" : ""
                      }`}
                    >
                      <TableCell>
                        {(idx + 1).toLocaleString("fa-IR")}
                      </TableCell>
                      <TableCell className="font-semibold text-primary">
                        {staff.label}
                      </TableCell>
                      <TableCell dir="ltr">{staff.phone || "—"}</TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {staff.canBeTherapist && (
                            <Badge variant="outline" className="text-[10px]">
                              درمانگر
                            </Badge>
                          )}
                          {staff.canBeAssistant && (
                            <Badge variant="outline" className="text-[10px]">
                              دستیار
                            </Badge>
                          )}
                          {staff.canBeReferrer && (
                            <Badge variant="outline" className="text-[10px]">
                              معرف
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            staffRules.length > 0 ? "default" : "secondary"
                          }
                          className="text-[10px]"
                        >
                          {staffRules.length.toLocaleString("fa-IR")} قانون
                        </Badge>
                      </TableCell>
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-7 text-xs"
                            onClick={() => openCreate(staff.value)}
                          >
                            <Plus className="ml-1 size-3" />
                            تعریف سهم
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 text-xs text-primary"
                            onClick={() =>
                              setSelectedPersonFilter((prev) =>
                                prev === staff.value ? "ALL" : staff.value
                              )
                            }
                          >
                            {isSelected ? "نمایش همه" : "مشاهده قوانین"}
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold">قوانین سهم ذخیره‌شده</h2>
            {selectedPersonFilter !== "ALL" && (
              <Badge variant="secondary" className="gap-1.5 text-xs">
                <span>
                  فیلتر:{" "}
                  {staffOptions.find((s) => s.value === selectedPersonFilter)
                    ?.label || ""}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedPersonFilter("ALL")}
                  className="text-muted-foreground hover:text-foreground"
                >
                  ×
                </button>
              </Badge>
            )}
          </div>
          <span className="text-xs text-muted-foreground">
            تعداد:{" "}
            <strong>{displayedRules.length.toLocaleString("fa-IR")}</strong> قانون
          </span>
        </div>

        <div className="overflow-x-auto rounded-xl border bg-card shadow-2xs">
          <Table>
            <TableHeader>
              <TableRow className="whitespace-nowrap bg-muted/50 text-xs">
                <TableHead className="text-right">پرسنل</TableHead>
                <TableHead className="text-right">نقش</TableHead>
                <TableHead className="text-right">سرویس</TableHead>
                <TableHead className="text-right">زیرسرویس</TableHead>
                <TableHead className="text-right">نوع محاسبه</TableHead>
                <TableHead className="text-right">مقدار</TableHead>
                <TableHead className="text-right">کسورات و سود کالا</TableHead>
                <TableHead className="text-right">بازه زمانی</TableHead>
                <TableHead className="text-right">وضعیت</TableHead>
                <TableHead className="text-right">عملیات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {displayedRules.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={10}
                    className="py-12 text-center text-xs text-muted-foreground"
                  >
                    قانونی ثبت نشده است. برای شروع «افزودن تعریف سهم» را بزنید.
                  </TableCell>
                </TableRow>
              ) : (
                displayedRules.map((r) => {
                  const hasAnyFlag =
                    r.deductPurchaseCost ||
                    r.removeProductCost ||
                    r.profitShare ||
                    r.deductDiscount ||
                    r.addExtraCharge ||
                    r.deductCreditFeeFromStaff ||
                    r.deductCreditFeeFromClinic;
                  return (
                    <TableRow
                      key={r.id}
                      className="whitespace-nowrap text-xs hover:bg-muted/30"
                    >
                      <TableCell className="font-semibold text-primary">
                        {r.clinicUserName}
                      </TableCell>
                      <TableCell>{ROLE_LABELS[r.role] || r.role}</TableCell>
                      <TableCell>{r.serviceTitle}</TableCell>
                      <TableCell>{r.subServiceTitle}</TableCell>
                      <TableCell>
                        {CALC_TYPE_LABELS[r.calcType] || r.calcType}
                      </TableCell>
                      <TableCell dir="ltr" className="font-bold">
                        {r.calcType === "PERCENT"
                          ? `${r.value.toLocaleString("fa-IR")}٪`
                          : `${formatToman(r.value)} تومان`}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap items-center gap-1">
                          {!hasAnyFlag && (
                            <Badge variant="outline" className="text-[10px]">
                              مبلغ نهایی خدمت
                            </Badge>
                          )}
                          {r.deductPurchaseCost && (
                            <Badge variant="secondary" className="text-[10px]">
                              کسر خرید کالا
                            </Badge>
                          )}
                          {r.removeProductCost && (
                            <Badge variant="secondary" className="text-[10px]">
                              کسر فروش کالا
                            </Badge>
                          )}
                          {r.profitShare && (
                            <Badge variant="secondary" className="text-[10px]">
                              سود فروش کالا
                            </Badge>
                          )}
                          {r.deductDiscount && (
                            <Badge variant="secondary" className="text-[10px]">
                              کسر تخفیف
                            </Badge>
                          )}
                          {r.addExtraCharge && (
                            <Badge variant="secondary" className="text-[10px]">
                              کسر اضافه پرداخت
                            </Badge>
                          )}
                          {r.deductCreditFeeFromStaff && (
                            <Badge variant="secondary" className="text-[10px]">
                              کسر کارمزد اعتباری از پرسنل
                            </Badge>
                          )}
                          {r.deductCreditFeeFromClinic && (
                            <Badge variant="secondary" className="text-[10px]">
                              کسر کارمزد اعتباری از کلینیک
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {r.effectiveFrom || r.effectiveTo ? (
                          <span>
                            {r.effectiveFrom
                              ? formatJalaliShort(r.effectiveFrom)
                              : "ابتدا"}{" "}
                            تا{" "}
                            {r.effectiveTo
                              ? formatJalaliShort(r.effectiveTo)
                              : "انتها"}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">همیشگی</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {r.isActive ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600">
                            <CheckCircle2 className="size-3.5" />
                            فعال
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-600">
                            <XCircle className="size-3.5" />
                            غیرفعال
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-7"
                            onClick={() => openEdit(r)}
                            aria-label="ویرایش"
                          >
                            <Edit3 className="size-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-7 text-destructive"
                            disabled={isPending}
                            onClick={() => handleDelete(r.id)}
                            aria-label="حذف"
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      <ResponsiveDialog
        open={openDialog}
        onOpenChange={setOpenDialog}
        drawerPosition="bottom"
      >
        <ResponsiveDialogContent className="sm:max-w-[620px]" dir="rtl">
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>
              {dialogMode === "create"
                ? "افزودن تعریف سهم جدید"
                : "ویرایش تعریف سهم"}
            </ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              نقش، سرویس، درصد یا مبلغ ثابت پرکیس و ترکیب کسورات/سود کالا را مشخص
              کنید.
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>

          <ResponsiveDialogPanel className="no-scrollbar max-h-[70vh] overflow-y-auto pt-2">
            <form id="ruleForm" onSubmit={handleSubmit} className="space-y-4">
              <FieldGroup>
                <Field>
                  <FieldLabel className="text-xs">پرسنل *</FieldLabel>
                  <Select
                    value={staffId}
                    items={staffSelectItems}
                    onValueChange={handleStaffChange}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="NONE">انتخاب پرسنل...</SelectItem>
                      {staffOptions.map((s) => (
                        <SelectItem key={s.value} value={s.value}>
                          {s.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>

                <Field>
                  <FieldLabel className="text-xs">نوع نقش *</FieldLabel>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <button
                      type="button"
                      disabled={
                        selectedStaff ? !selectedStaff.canBeTherapist : false
                      }
                      onClick={() => setRole("THERAPIST")}
                      className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                        role === "THERAPIST"
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border bg-background hover:bg-muted/50"
                      }`}
                    >
                      <Stethoscope className="size-4" />
                      <span>درمانگر</span>
                    </button>
                    <button
                      type="button"
                      disabled={
                        selectedStaff ? !selectedStaff.canBeAssistant : false
                      }
                      onClick={() => setRole("ASSISTANT")}
                      className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                        role === "ASSISTANT"
                          ? "border-emerald-600 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                          : "border-border bg-background hover:bg-muted/50"
                      }`}
                    >
                      <UserPlus className="size-4" />
                      <span>دستیار درمان</span>
                    </button>
                    <button
                      type="button"
                      disabled={
                        selectedStaff ? !selectedStaff.canBeReferrer : false
                      }
                      onClick={() => setRole("REFERRER")}
                      className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                        role === "REFERRER"
                          ? "border-sky-600 bg-sky-500/10 text-sky-700 dark:text-sky-300"
                          : "border-border bg-background hover:bg-muted/50"
                      }`}
                    >
                      <Users className="size-4" />
                      <span>معرف (همکار)</span>
                    </button>
                  </div>
                </Field>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field>
                    <FieldLabel className="text-xs">خدمات</FieldLabel>
                    <Select
                      value={serviceId}
                      items={serviceSelectItems}
                      onValueChange={(v) => {
                        setServiceId(v || "ALL");
                        setSubServiceId("ALL");
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ALL">همه خدمات</SelectItem>
                        {services.map((s) => (
                          <SelectItem key={s.id} value={s.id}>
                            {s.title}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>

                  <Field>
                    <FieldLabel className="text-xs">زیرخدمات</FieldLabel>
                    <Select
                      value={subServiceId}
                      disabled={serviceId === "ALL"}
                      items={subServiceSelectItems}
                      onValueChange={(v) => setSubServiceId(v || "ALL")}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ALL">همه زیرخدمات</SelectItem>
                        {filteredSubServices.map((ss) => (
                          <SelectItem key={ss.id} value={ss.id}>
                            {ss.title}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                </div>

                <div className="space-y-3 rounded-xl border bg-muted/20 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold">
                      <Percent className="size-4 text-primary" />
                      <span>نوع سهم و مبلغ/درصد</span>
                    </div>
                    <RadioGroup
                      value={calcType}
                      onValueChange={(v) =>
                        setCalcType((v as CalcType) || "PERCENT")
                      }
                      className="flex items-center gap-4"
                    >
                      <div className="flex items-center gap-1.5">
                        <RadioGroupItem value="PERCENT" id="calc-percent" />
                        <Label
                          htmlFor="calc-percent"
                          className="cursor-pointer text-xs"
                        >
                          درصدی
                        </Label>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <RadioGroupItem value="FIXED_AMOUNT" id="calc-fixed" />
                        <Label
                          htmlFor="calc-fixed"
                          className="cursor-pointer text-xs"
                        >
                          مبلغ ثابت (پرکیس)
                        </Label>
                      </div>
                    </RadioGroup>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Field>
                      <FieldLabel className="text-xs">
                        {calcType === "PERCENT"
                          ? "سهم شخص (٪) *"
                          : "مبلغ ثابت پرکیس (تومان) *"}
                      </FieldLabel>
                      <Input
                        dir="ltr"
                        type="text"
                        placeholder={
                          calcType === "PERCENT" ? "0-100" : "مثلاً 250000"
                        }
                        value={value}
                        onChange={(e) => setValue(e.target.value)}
                      />
                    </Field>
                    {calcType === "PERCENT" && (
                      <Field>
                        <FieldLabel className="text-xs">
                          باقیمانده درصد مبنا (٪)
                        </FieldLabel>
                        <Input
                          dir="ltr"
                          readOnly
                          disabled
                          value={String(
                            Math.max(0, 100 - parsedPercentForClinicPreview)
                          )}
                          className="bg-muted"
                        />
                      </Field>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 rounded-xl border bg-muted/15 p-3.5 text-xs sm:grid-cols-2">
                  <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border bg-background px-3 py-2">
                    <span>کسر قیمت خرید کالا</span>
                    <Switch
                      checked={deductPurchaseCost}
                      onCheckedChange={setDeductPurchaseCost}
                    />
                  </label>
                  <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border bg-background px-3 py-2">
                    <span>کسر قیمت فروش کالا</span>
                    <Switch
                      checked={removeProductCost}
                      onCheckedChange={setRemoveProductCost}
                    />
                  </label>
                  <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border bg-background px-3 py-2">
                    <span>مشارکت در سود فروش کالا</span>
                    <Switch
                      checked={profitShare}
                      onCheckedChange={setProfitShare}
                    />
                  </label>
                  <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border bg-background px-3 py-2">
                    <span>کسر تخفیف</span>
                    <Switch
                      checked={deductDiscount}
                      onCheckedChange={setDeductDiscount}
                    />
                  </label>
                  <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border bg-background px-3 py-2">
                    <span>کسر اضافه پرداخت</span>
                    <Switch
                      checked={addExtraCharge}
                      onCheckedChange={setAddExtraCharge}
                    />
                  </label>
                  <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border bg-background px-3 py-2">
                    <span>کسر کارمزد اعتباری از سهم پرسنل</span>
                    <Switch
                      checked={deductCreditFeeFromStaff}
                      onCheckedChange={setDeductCreditFeeFromStaff}
                    />
                  </label>
                  <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border bg-background px-3 py-2 sm:col-span-2">
                    <span>کسر کارمزد اعتباری از سهم کلینیک</span>
                    <Switch
                      checked={deductCreditFeeFromClinic}
                      onCheckedChange={setDeductCreditFeeFromClinic}
                    />
                  </label>
                </div>

                <div className="space-y-3 rounded-xl border bg-muted/15 p-3.5">
                  <div className="text-xs font-bold">بازه‌های زمانی سهم</div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Field>
                      <FieldLabel className="text-xs">از تاریخ</FieldLabel>
                      <DatePicker
                        calendarType="shamsi"
                        value={effectiveFrom}
                        onValueChange={setEffectiveFrom}
                      />
                    </Field>
                    <Field>
                      <FieldLabel className="text-xs">تا تاریخ</FieldLabel>
                      <DatePicker
                        calendarType="shamsi"
                        value={effectiveTo}
                        onValueChange={setEffectiveTo}
                      />
                    </Field>
                  </div>
                </div>

                <label className="flex cursor-pointer items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs">
                  <span className="font-medium">وضعیت قانون (فعال)</span>
                  <Switch checked={isActive} onCheckedChange={setIsActive} />
                </label>
              </FieldGroup>
            </form>
          </ResponsiveDialogPanel>

          <ResponsiveDialogFooter>
            <ResponsiveDialogDesktopOnly>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpenDialog(false)}
              >
                انصراف
              </Button>
            </ResponsiveDialogDesktopOnly>
            <Button type="submit" form="ruleForm" disabled={isPending}>
              {dialogMode === "create" ? "افزودن" : "به‌روزرسانی"}
            </Button>
          </ResponsiveDialogFooter>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </div>
  );
}
