// components/clinic-dashboard/percase-commission/transactions-client.tsx
"use client";

import { useState, useMemo, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Building2,
  FileText,
  RefreshCw,
  Search,
  Settings2,
  Stethoscope,
  TrendingUp,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AccountingStatCard,
  CollapsibleFilterPanel,
  QuickDateRangeBar,
  formatJalaliShort,
  formatTimeShort,
  formatToman,
  getTodayDate,
} from "@/components/clinic-dashboard/accounting/accounting-shared";
import {
  getCommissionTransactions,
  type AppliedRuleInfo,
  type CommissionRole,
  type CommissionSummaryTotals,
  type CommissionTransactionRow,
  type StaffCommissionSummaryRow,
} from "@/app/clinic-dashboard/(dashboard)/percase-commission/actions";

interface ServiceOption {
  id: string;
  title: string;
  subServices: { id: string; title: string }[];
}

interface StaffOption {
  value: string;
  label: string;
  canBeTherapist?: boolean;
  canBeAssistant?: boolean;
  canBeReferrer?: boolean;
}

interface TransactionsClientProps {
  initialFromIso?: string | null;
  initialToIso?: string | null;
  services: ServiceOption[];
  staffOptions: StaffOption[];
}

const EMPTY_SUMMARY: CommissionSummaryTotals = {
  clinicTotal: 0,
  therapistTotal: 0,
  assistantTotal: 0,
  referrerTotal: 0,
  staffGrandTotal: 0,
  serviceGrandTotal: 0,
};

function formatRuleBadge(rule: AppliedRuleInfo | null): string | null {
  if (!rule) return null;
  const valText =
    rule.calcType === "PERCENT"
      ? `${rule.value.toLocaleString("fa-IR")}٪`
      : `${formatToman(rule.value)} تومان پرکیس`;
  const flags: string[] = [];
  if (rule.deductPurchaseCost) flags.push("کسر خرید");
  if (rule.removeProductCost) flags.push("کسر فروش");
  if (rule.profitShare) flags.push("سود کالا");
  if (rule.deductDiscount) flags.push("کسر تخفیف");
  if (rule.addExtraCharge) flags.push("کسر اضافه‌پرداخت");
  if (rule.deductCreditFeeFromStaff) flags.push("کسر کارمزد اعتباری از پرسنل");
  if (rule.deductCreditFeeFromClinic) flags.push("کسر کارمزد اعتباری از کلینیک");
  return flags.length > 0 ? `${valText} (${flags.join("، ")})` : valText;
}

function formatAmountOrDash(amount: number) {
  return amount > 0 ? formatToman(amount) : "—";
}

export function TransactionsClient({
  initialFromIso,
  initialToIso,
  services,
  staffOptions,
}: TransactionsClientProps) {
  const router = useRouter();

  const [fromDate, setFromDate] = useState<Date | null>(() =>
    initialFromIso ? new Date(initialFromIso) : getTodayDate()
  );
  const [toDate, setToDate] = useState<Date | null>(() =>
    initialToIso ? new Date(initialToIso) : getTodayDate()
  );
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [selectedSubServiceIds, setSelectedSubServiceIds] = useState<string[]>(
    []
  );
  const [personId, setPersonId] = useState<string>("ALL");
  const [role, setRole] = useState<"ALL" | CommissionRole>("ALL");
  const [page, setPage] = useState(1);
  const pageSize = 50;

  const [data, setData] = useState<CommissionTransactionRow[]>([]);
  const [summaryCards, setSummaryCards] =
    useState<CommissionSummaryTotals>(EMPTY_SUMMARY);
  const [staffSummary, setStaffSummary] = useState<StaffCommissionSummaryRow[]>(
    []
  );
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(false);

  const availableSubServices = useMemo(() => {
    const sourceServices =
      selectedServiceIds.length > 0
        ? services.filter((s) => selectedServiceIds.includes(s.id))
        : services;

    return sourceServices.flatMap((s) =>
      s.subServices.map((ss) => ({
        id: ss.id,
        title: ss.title,
        serviceId: s.id,
        serviceTitle: s.title,
      }))
    );
  }, [services, selectedServiceIds]);

  const serviceTitleMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of services) map.set(s.id, s.title);
    return map;
  }, [services]);

  const subServiceInfoMap = useMemo(() => {
    const map = new Map<string, { title: string; serviceTitle: string }>();
    for (const s of services) {
      for (const ss of s.subServices) {
        map.set(ss.id, { title: ss.title, serviceTitle: s.title });
      }
    }
    return map;
  }, [services]);

  const fetchTransactions = useCallback(
    async (opts?: {
      nextPage?: number;
      nextFrom?: Date | null;
      nextTo?: Date | null;
      nextServiceIds?: string[];
      nextSubServiceIds?: string[];
      nextPersonId?: string;
      nextRole?: "ALL" | CommissionRole;
    }) => {
      setLoading(true);
      try {
        const targetPage = opts?.nextPage ?? page;
        const targetFrom =
          opts?.nextFrom !== undefined ? opts.nextFrom : fromDate;
        const targetTo = opts?.nextTo !== undefined ? opts.nextTo : toDate;
        const targetServiceIds = opts?.nextServiceIds ?? selectedServiceIds;
        const targetSubServiceIds =
          opts?.nextSubServiceIds ?? selectedSubServiceIds;
        const targetPersonId = opts?.nextPersonId ?? personId;
        const targetRole = opts?.nextRole ?? role;

        const res = await getCommissionTransactions({
          fromDate: targetFrom?.toISOString() || null,
          toDate: targetTo?.toISOString() || null,
          serviceIds: targetServiceIds.length > 0 ? targetServiceIds : null,
          subServiceIds:
            targetSubServiceIds.length > 0 ? targetSubServiceIds : null,
          personId: targetPersonId !== "ALL" ? targetPersonId : null,
          role: targetRole !== "ALL" ? targetRole : null,
          page: targetPage,
          pageSize,
        });

        if (res.success) {
          setData(res.data || []);
          setSummaryCards(res.summaryCards || EMPTY_SUMMARY);
          setStaffSummary(res.staffSummary || []);
          setTotalCount(res.totalCount || 0);
          setTotalPages(res.totalPages || 0);
        } else {
          toast.error(res.error || "خطا در دریافت تراکنش‌ها.");
        }
      } catch (err: unknown) {
        toast.error(err instanceof Error ? err.message : "خطای ناشناخته.");
      } finally {
        setLoading(false);
      }
    },
    [
      fromDate,
      toDate,
      selectedServiceIds,
      selectedSubServiceIds,
      personId,
      role,
      page,
    ]
  );

  useEffect(() => {
    fetchTransactions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleAddService(val: string | null) {
    if (!val || val === "PLACEHOLDER") return;
    setSelectedServiceIds((prev) => (prev.includes(val) ? prev : [...prev, val]));
  }

  function handleRemoveService(id: string) {
    const nextServices = selectedServiceIds.filter((s) => s !== id);
    setSelectedServiceIds(nextServices);
  }

  function handleAddSubService(val: string | null) {
    if (!val || val === "PLACEHOLDER") return;
    setSelectedSubServiceIds((prev) =>
      prev.includes(val) ? prev : [...prev, val]
    );
  }

  function handleRemoveSubService(id: string) {
    setSelectedSubServiceIds((prev) => prev.filter((ss) => ss !== id));
  }

  function handleSearch(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    setPage(1);
    fetchTransactions({ nextPage: 1 });
  }

  function resetFilters() {
    const today = getTodayDate();
    setFromDate(today);
    setToDate(today);
    setSelectedServiceIds([]);
    setSelectedSubServiceIds([]);
    setPersonId("ALL");
    setRole("ALL");
    setPage(1);
    fetchTransactions({
      nextPage: 1,
      nextFrom: today,
      nextTo: today,
      nextServiceIds: [],
      nextSubServiceIds: [],
      nextPersonId: "ALL",
      nextRole: "ALL",
    });
  }

  const serviceItems = useMemo(
    () => [
      { value: "PLACEHOLDER", label: "افزودن خدمت..." },
      ...services.map((s) => ({ value: s.id, label: s.title })),
    ],
    [services]
  );

  const subServiceItems = useMemo(
    () => [
      { value: "PLACEHOLDER", label: "افزودن زیرخدمت..." },
      ...availableSubServices.map((ss) => ({
        value: ss.id,
        label: `${ss.serviceTitle} — ${ss.title}`,
      })),
    ],
    [availableSubServices]
  );

  const staffItems = useMemo(
    () => [
      { value: "ALL", label: "همه پرسنل" },
      ...staffOptions.map((s) => ({ value: s.value, label: s.label })),
    ],
    [staffOptions]
  );

  const hasSelectedServiceFilters =
    selectedServiceIds.length > 0 || selectedSubServiceIds.length > 0;

  return (
    <div className="space-y-5" dir="rtl">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold">
            کمیسیون و پرکیس — گزارش تراکنش‌ها
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            محاسبه زنده بر اساس قیمت نهایی خدمات و قوانین ذخیره‌شده با تفکیک
            کارمزد اعتباری کل، سهم مراجع و سهم تقبل‌شده
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <QuickDateRangeBar
            onSelectRange={(f, t) => {
              setFromDate(f);
              setToDate(t);
              setPage(1);
              fetchTransactions({ nextPage: 1, nextFrom: f, nextTo: t });
            }}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            nativeButton={false}
            render={<Link href="/clinic-dashboard/percase-commission" />}
          >
            <Settings2 className="ml-1.5 size-4" />
            تنظیم قوانین
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => fetchTransactions()}
            disabled={loading}
          >
            <RefreshCw
              className={`ml-1.5 size-4 ${loading ? "animate-spin" : ""}`}
            />
            بروزرسانی
          </Button>
        </div>
      </div>

      <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-200">
        محاسبات این صفحه مستقیماً از روی مبلغ نهایی خدمات ارائه‌شده و قوانین
        ثبت‌شده در دیتابیس انجام می‌شود؛ از کل کارمزد سرویس اعتباری، تنها سهم
        تقبل‌شده (مابه‌التفاوت کل کارمزد و سهم مراجع) در صورت فعال بودن سوییچ از
        سهم پرسنل یا کلینیک کسر می‌گردد.
      </div>

      <CollapsibleFilterPanel
        resetLabel="بازنشانی به امروز"
        onReset={resetFilters}
      >
        <form onSubmit={handleSearch} className="space-y-4">
          <FieldGroup>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
              <Field>
                <FieldLabel className="text-xs">از تاریخ</FieldLabel>
                <DatePicker
                  calendarType="shamsi"
                  value={fromDate}
                  onValueChange={setFromDate}
                />
              </Field>
              <Field>
                <FieldLabel className="text-xs">تا تاریخ</FieldLabel>
                <DatePicker
                  calendarType="shamsi"
                  value={toDate}
                  onValueChange={setToDate}
                />
              </Field>
              <Field>
                <FieldLabel className="text-xs">خدمات (چندتایی)</FieldLabel>
                <Select
                  value="PLACEHOLDER"
                  items={serviceItems}
                  onValueChange={handleAddService}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="PLACEHOLDER">افزودن خدمت...</SelectItem>
                    {services.map((s) => (
                      <SelectItem
                        key={s.id}
                        value={s.id}
                        disabled={selectedServiceIds.includes(s.id)}
                      >
                        {s.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field>
                <FieldLabel className="text-xs">زیرخدمات (چندتایی)</FieldLabel>
                <Select
                  value="PLACEHOLDER"
                  items={subServiceItems}
                  onValueChange={handleAddSubService}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="PLACEHOLDER">
                      افزودن زیرخدمت...
                    </SelectItem>
                    {availableSubServices.map((ss) => (
                      <SelectItem
                        key={ss.id}
                        value={ss.id}
                        disabled={selectedSubServiceIds.includes(ss.id)}
                      >
                        {ss.serviceTitle} — {ss.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field>
                <FieldLabel className="text-xs">پرسنل</FieldLabel>
                <Select
                  value={personId}
                  items={staffItems}
                  onValueChange={(v) => setPersonId(v || "ALL")}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">همه پرسنل</SelectItem>
                    {staffOptions.map((s) => (
                      <SelectItem key={s.value} value={s.value}>
                        {s.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field>
                <FieldLabel className="text-xs">نقش</FieldLabel>
                <Select
                  value={role}
                  items={[
                    { value: "ALL", label: "همه نقش‌ها" },
                    { value: "THERAPIST", label: "درمانگر" },
                    { value: "ASSISTANT", label: "دستیار درمان" },
                    { value: "REFERRER", label: "معرف (همکار)" },
                  ]}
                  onValueChange={(v) =>
                    setRole((v as "ALL" | CommissionRole) || "ALL")
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">همه نقش‌ها</SelectItem>
                    <SelectItem value="THERAPIST">درمانگر</SelectItem>
                    <SelectItem value="ASSISTANT">دستیار درمان</SelectItem>
                    <SelectItem value="REFERRER">معرف (همکار)</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            </div>
          </FieldGroup>

          {hasSelectedServiceFilters && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-dashed bg-muted/20 p-2.5">
              <span className="text-xs font-medium text-muted-foreground">
                فیلترهای انتخاب‌شده:
              </span>
              {selectedServiceIds.map((id) => (
                <Badge
                  key={`srv-${id}`}
                  variant="secondary"
                  className="gap-1.5 py-1 pr-2.5 pl-1.5 text-xs"
                >
                  <span>خدمت: {serviceTitleMap.get(id) || id}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveService(id)}
                    className="rounded-full p-0.5 text-muted-foreground transition-colors hover:bg-destructive/15 hover:text-destructive"
                    aria-label="حذف خدمت"
                  >
                    <X className="size-3" />
                  </button>
                </Badge>
              ))}
              {selectedSubServiceIds.map((id) => {
                const info = subServiceInfoMap.get(id);
                return (
                  <Badge
                    key={`sub-${id}`}
                    variant="outline"
                    className="gap-1.5 border-primary/40 bg-primary/10 py-1 pr-2.5 pl-1.5 text-xs text-primary"
                  >
                    <span>
                      زیرخدمت:{" "}
                      {info ? `${info.serviceTitle} — ${info.title}` : id}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveSubService(id)}
                      className="rounded-full p-0.5 text-primary/80 transition-colors hover:bg-destructive/15 hover:text-destructive"
                      aria-label="حذف زیرخدمت"
                    >
                      <X className="size-3" />
                    </button>
                  </Badge>
                );
              })}
            </div>
          )}

          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              type="submit"
              disabled={loading}
              className="w-full sm:w-auto"
            >
              <Search className="ml-1.5 size-4" />
              جستجو و محاسبه
            </Button>
          </div>
        </form>
      </CollapsibleFilterPanel>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <AccountingStatCard
          title="جمع سهم کلینیک"
          amount={summaryCards.clinicTotal}
          icon={<Building2 className="size-4" />}
          tone="amber"
        />
        <AccountingStatCard
          title="جمع سهم معرف‌ها"
          amount={summaryCards.referrerTotal}
          icon={<Users className="size-4" />}
          tone="blue"
        />
        <AccountingStatCard
          title="جمع سهم درمانگرها"
          amount={summaryCards.therapistTotal}
          icon={<TrendingUp className="size-4" />}
          tone="emerald"
        />
        <AccountingStatCard
          title="جمع سهم دستیاران درمان"
          amount={summaryCards.assistantTotal}
          icon={<UserPlus className="size-4" />}
          tone="rose"
        />
      </div>

      <Tabs defaultValue="summary" dir="rtl" className="space-y-4">
        <TabsList className="flex w-full flex-wrap justify-start gap-1 [&_[data-slot=tabs-indicator]]:hidden">
          <TabsTrigger
            value="summary"
            className="gap-1.5 data-[active]:bg-primary data-[active]:text-primary-foreground data-[active]:shadow-xs"
          >
            <Stethoscope className="size-3.5" />
            خلاصه تراکنش‌ها (جمع‌بندی سهم‌ها)
          </TabsTrigger>
          <TabsTrigger
            value="details"
            className="gap-1.5 data-[active]:bg-primary data-[active]:text-primary-foreground data-[active]:shadow-xs"
          >
            <FileText className="size-3.5" />
            جزئیات تراکنش‌ها ({totalCount.toLocaleString("fa-IR")})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="summary" className="space-y-3">
          <div className="overflow-x-auto rounded-xl border bg-card shadow-2xs">
            <Table>
              <TableHeader>
                <TableRow className="whitespace-nowrap bg-muted/50 text-xs">
                  <TableHead className="text-right">ردیف</TableHead>
                  <TableHead className="text-right">نام و نام خانوادگی</TableHead>
                  <TableHead className="text-right">سهم معرف (تومان)</TableHead>
                  <TableHead className="text-right">
                    سهم درمانگر (تومان)
                  </TableHead>
                  <TableHead className="text-right">
                    سهم دستیار درمان (تومان)
                  </TableHead>
                  <TableHead className="text-right">جمع کل (تومان)</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {staffSummary.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="py-10 text-center text-xs text-muted-foreground"
                    >
                      {loading
                        ? "در حال محاسبه..."
                        : "در این بازه سهمی برای پرسنل محاسبه نشد."}
                    </TableCell>
                  </TableRow>
                ) : (
                  staffSummary.map((row, idx) => (
                    <TableRow
                      key={row.clinicUserId}
                      className="whitespace-nowrap text-xs"
                    >
                      <TableCell className="tabular-nums">
                        {(idx + 1).toLocaleString("fa-IR")}
                      </TableCell>
                      <TableCell className="font-semibold text-primary">
                        {row.fullName}
                      </TableCell>
                      <TableCell dir="ltr" className="text-right tabular-nums">
                        {formatToman(row.referrerShare)}
                      </TableCell>
                      <TableCell dir="ltr" className="text-right tabular-nums">
                        {formatToman(row.therapistShare)}
                      </TableCell>
                      <TableCell dir="ltr" className="text-right tabular-nums">
                        {formatToman(row.assistantShare)}
                      </TableCell>
                      <TableCell
                        dir="ltr"
                        className="text-right font-bold tabular-nums text-emerald-600"
                      >
                        {formatToman(row.totalShare)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value="details" className="space-y-3">
          <div className="text-xs text-muted-foreground">
            نمایش <strong>{data.length.toLocaleString("fa-IR")}</strong> از{" "}
            <strong>{totalCount.toLocaleString("fa-IR")}</strong> تراکنش
          </div>

          <div className="overflow-x-auto rounded-xl border bg-card shadow-2xs">
            <Table className="w-max min-w-full border-collapse">
              <TableHeader>
                <TableRow className="whitespace-nowrap bg-muted/50 text-xs">
                  <TableHead className="px-3 text-right">ردیف</TableHead>
                  <TableHead className="px-3 text-right">نام مراجع</TableHead>
                  <TableHead className="px-3 text-right">
                    تاریخ ثبت سرویس
                  </TableHead>
                  <TableHead className="px-3 text-right">شماره تماس</TableHead>
                  <TableHead className="px-3 text-right">سرویس</TableHead>
                  <TableHead className="px-3 text-right">مبلغ سرویس</TableHead>
                  <TableHead className="px-3 text-right">مبلغ تخفیف</TableHead>
                  <TableHead className="px-3 text-right">اضافه پرداخت</TableHead>
                  <TableHead className="px-3 text-right">کارتخوان</TableHead>
                  <TableHead className="px-3 text-right">کارت به کارت</TableHead>
                  <TableHead className="px-3 text-right">نقد</TableHead>
                  <TableHead className="px-3 text-right">کیف پول</TableHead>
                  <TableHead className="px-3 text-right">
                    سرویس اعتباری
                  </TableHead>
                  <TableHead className="px-3 text-right">اقساط</TableHead>
                  <TableHead className="px-3 text-right">
                    کل کارمزد اعتباری
                  </TableHead>
                  <TableHead className="px-3 text-right">
                    کارمزد اعتباری (سهم مراجع)
                  </TableHead>
                  <TableHead className="px-3 text-right">
                    کارمزد اعتباری (سهم کلینیک/پرسنل)
                  </TableHead>
                  <TableHead className="px-3 text-right">
                    کالاهای مصرفی
                  </TableHead>
                  <TableHead className="px-3 text-right">
                    هزینه خرید کالا
                  </TableHead>
                  <TableHead className="px-3 text-right">
                    هزینه فروش کالا
                  </TableHead>
                  <TableHead className="px-3 text-right">سود کالا</TableHead>
                  <TableHead className="px-3 text-right">کمیسیون شخص</TableHead>
                  <TableHead className="px-3 text-right">
                    کمیسیون کلینیک
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={23}
                      className="py-10 text-center text-xs text-muted-foreground"
                    >
                      {loading
                        ? "در حال دریافت داده‌ها..."
                        : "تراکنشی یافت نشد"}
                    </TableCell>
                  </TableRow>
                ) : (
                  data.map((r, idx) => {
                    const refBadge = formatRuleBadge(r.referrerRule);
                    const thBadge = formatRuleBadge(r.therapistRule);
                    return (
                      <TableRow
                        key={r.id}
                        onClick={() =>
                          router.push(`/clinic-dashboard/clients/${r.clientId}`)
                        }
                        className="cursor-pointer whitespace-nowrap text-xs hover:bg-primary/5"
                      >
                        <TableCell className="px-3 align-middle tabular-nums">
                          {((page - 1) * pageSize + idx + 1).toLocaleString(
                            "fa-IR"
                          )}
                        </TableCell>
                        <TableCell className="px-3 align-middle font-semibold text-primary">
                          {r.clientName}
                        </TableCell>
                        <TableCell className="px-3 align-middle tabular-nums">
                          {formatJalaliShort(r.performedAtIso)} —{" "}
                          {formatTimeShort(r.performedAtIso)}
                        </TableCell>
                        <TableCell
                          dir="ltr"
                          className="px-3 text-right align-middle font-mono tabular-nums"
                        >
                          {r.clientPhone}
                        </TableCell>
                        <TableCell className="px-3 align-middle">
                          {r.serviceTitle} — {r.subServiceTitle}
                        </TableCell>
                        <TableCell
                          dir="ltr"
                          className="px-3 text-right align-middle font-semibold tabular-nums"
                        >
                          {formatToman(r.serviceAmount)}
                        </TableCell>
                        <TableCell
                          dir="ltr"
                          className="px-3 text-right align-middle tabular-nums text-rose-500"
                        >
                          {formatAmountOrDash(r.discountShare)}
                        </TableCell>
                        <TableCell
                          dir="ltr"
                          className="px-3 text-right align-middle tabular-nums text-emerald-500"
                        >
                          {formatAmountOrDash(r.extraChargeShare)}
                        </TableCell>
                        <TableCell
                          dir="ltr"
                          className="px-3 text-right align-middle tabular-nums"
                        >
                          {formatAmountOrDash(r.posAmount)}
                        </TableCell>
                        <TableCell
                          dir="ltr"
                          className="px-3 text-right align-middle tabular-nums"
                        >
                          {formatAmountOrDash(r.cardToCardAmount)}
                        </TableCell>
                        <TableCell
                          dir="ltr"
                          className="px-3 text-right align-middle tabular-nums"
                        >
                          {formatAmountOrDash(r.cashAmount)}
                        </TableCell>
                        <TableCell
                          dir="ltr"
                          className="px-3 text-right align-middle tabular-nums"
                        >
                          {formatAmountOrDash(r.walletAmount)}
                        </TableCell>
                        <TableCell
                          dir="ltr"
                          className="px-3 text-right align-middle tabular-nums text-sky-500"
                        >
                          {formatAmountOrDash(r.creditAmount)}
                        </TableCell>
                        <TableCell
                          dir="ltr"
                          className="px-3 text-right align-middle tabular-nums"
                        >
                          {formatAmountOrDash(r.installmentsAmount)}
                        </TableCell>
                        <TableCell
                          dir="ltr"
                          className="px-3 text-right align-middle font-semibold tabular-nums text-yellow-500"
                        >
                          {formatAmountOrDash(r.creditTotalFeeAmount)}
                        </TableCell>
                        <TableCell
                          dir="ltr"
                          className="px-3 text-right align-middle tabular-nums text-amber-500"
                        >
                          {formatAmountOrDash(r.creditClientFeeAmount)}
                        </TableCell>
                        <TableCell
                          dir="ltr"
                          className="px-3 text-right align-middle tabular-nums text-orange-500"
                        >
                          {formatAmountOrDash(r.creditAssumedFeeAmount)}
                        </TableCell>
                        <TableCell className="max-w-[220px] truncate px-3 align-middle text-muted-foreground">
                          {r.consumablesText}
                        </TableCell>
                        <TableCell
                          dir="ltr"
                          className="px-3 text-right align-middle tabular-nums"
                        >
                          {formatAmountOrDash(r.purchaseCost)}
                        </TableCell>
                        <TableCell
                          dir="ltr"
                          className="px-3 text-right align-middle tabular-nums"
                        >
                          {formatAmountOrDash(r.sellCost)}
                        </TableCell>
                        <TableCell
                          dir="ltr"
                          className="px-3 text-right align-middle tabular-nums text-emerald-500"
                        >
                          {formatAmountOrDash(r.productProfit)}
                        </TableCell>
                        <TableCell className="px-3 align-middle">
                          <div className="flex flex-col gap-1">
                            {r.therapistName && (
                              <div className="flex items-center gap-1.5">
                                <span className="font-medium">
                                  {r.therapistName}
                                </span>
                                {thBadge && (
                                  <Badge
                                    variant="outline"
                                    className="px-1.5 py-0 text-[10px]"
                                  >
                                    {thBadge}
                                  </Badge>
                                )}
                                <span className="font-bold tabular-nums text-emerald-500">
                                  {formatToman(r.therapistShare)}
                                </span>
                              </div>
                            )}
                            {r.referrerName && r.referrerShare > 0 && (
                              <div className="flex items-center gap-1.5">
                                <span className="font-medium">
                                  {r.referrerName}
                                </span>
                                {refBadge && (
                                  <Badge
                                    variant="outline"
                                    className="px-1.5 py-0 text-[10px]"
                                  >
                                    {refBadge}
                                  </Badge>
                                )}
                                <span className="font-bold tabular-nums text-sky-500">
                                  {formatToman(r.referrerShare)}
                                </span>
                              </div>
                            )}
                            {r.assistantShare > 0 && (
                              <div className="flex items-center gap-1.5">
                                <span className="font-medium">
                                  {r.assistantNames}
                                </span>
                                <span className="font-bold tabular-nums text-rose-500">
                                  {formatToman(r.assistantShare)}
                                </span>
                              </div>
                            )}
                            {!r.therapistName &&
                              r.referrerShare === 0 &&
                              r.assistantShare === 0 && (
                                <span className="text-muted-foreground">—</span>
                              )}
                          </div>
                        </TableCell>
                        <TableCell
                          dir="ltr"
                          className="px-3 text-right align-middle font-bold tabular-nums text-amber-500"
                        >
                          {formatToman(r.clinicShare)}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
      </Tabs>

      {totalPages > 1 && (
        <div className="flex items-center justify-between gap-2 text-xs">
          <div>
            صفحه <strong>{page.toLocaleString("fa-IR")}</strong> از{" "}
            <strong>{totalPages.toLocaleString("fa-IR")}</strong>
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page <= 1 || loading}
              onClick={() => {
                const next = page - 1;
                setPage(next);
                fetchTransactions({ nextPage: next });
              }}
            >
              قبلی
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page >= totalPages || loading}
              onClick={() => {
                const next = page + 1;
                setPage(next);
                fetchTransactions({ nextPage: next });
              }}
            >
              بعدی
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
