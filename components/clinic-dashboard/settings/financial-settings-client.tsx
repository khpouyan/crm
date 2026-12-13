// components/clinic-dashboard/financial-settings-client.tsx
"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Landmark,
  CreditCard,
  Percent,
  Plus,
  Pencil,
  Trash2,
  CheckCircle2,
  XCircle,
  Loader2,
  Copy,
  Check,
  Calculator,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CardNumberInput, ShabaInput } from "@/components/ui/bank-input";
import {
  getIranianBankByCardNumber,
  getIranianBankByShaba,
} from "@/lib/localization/iranian-bank";
import {
  ResponsiveDialog,
  ResponsiveDialogTrigger,
  ResponsiveDialogContent,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  ResponsiveDialogDescription,
  ResponsiveDialogPanel,
  ResponsiveDialogFooter,
  ResponsiveDialogClose,
  ResponsiveDialogDesktopOnly,
} from "@/components/ui/responsive-dialog";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import {
  upsertBankAccountAction,
  deleteBankAccountAction,
  upsertPaymentTerminalAction,
  deletePaymentTerminalAction,
  upsertCreditProviderAction,
  deleteCreditProviderAction,
} from "@/app/clinic-dashboard/(dashboard)/settings/financial/actions";
import { cn } from "@/lib/core/utils";

interface BankAccountItem {
  id: string;
  bankName: string;
  accountNumber: string;
  cardNumber: string | null;
  iban: string | null;
  ownerName: string;
  isActive: boolean;
}

interface TerminalItem {
  id: string;
  bankAccountId: string;
  bankName: string;
  name: string;
  type: string;
  terminalCode: string | null;
  isActive: boolean;
}

interface CreditProviderItem {
  id: string;
  title: string;
  commissionPercent: number;
  clientFeePercent: number;
  isActive: boolean;
}

interface FinancialSettingsClientProps {
  bankAccounts: BankAccountItem[];
  terminals: TerminalItem[];
  creditProviders: CreditProviderItem[];
}

type DeleteTarget =
  | { kind: "credit"; id: string; title: string }
  | { kind: "bank"; id: string; title: string }
  | { kind: "terminal"; id: string; title: string };

const TERMINAL_TYPE_OPTIONS = [
  { value: "POS", label: "کارت‌خوان فیزیکی (POS)" },
  { value: "MOBILE_POS", label: "کارت‌خوان سیار" },
  { value: "IPG", label: "درگاه پرداخت اینترنتی" },
];

function getTerminalTypeLabel(type: string): string {
  return (
    TERMINAL_TYPE_OPTIONS.find((item) => item.value === type)?.label ||
    "کارت‌خوان (POS)"
  );
}

function resolveDetectedBankName(params: {
  fallbackName: string;
  cardNumber?: string | null;
  iban?: string | null;
}): string {
  if (params.cardNumber) {
    const byCard = getIranianBankByCardNumber(params.cardNumber);
    if (byCard?.name) return byCard.name;
  }
  if (params.iban) {
    const byShaba = getIranianBankByShaba(params.iban);
    if (byShaba?.name) return byShaba.name;
  }
  return params.fallbackName;
}

export function FinancialSettingsClient({
  bankAccounts,
  terminals,
  creditProviders,
}: FinancialSettingsClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);

  // مودال سرویس اعتباری
  const [creditModalOpen, setCreditModalOpen] = useState(false);
  const [editingCredit, setEditingCredit] = useState<CreditProviderItem | null>(
    null
  );
  const [cpTitle, setCpTitle] = useState("");
  const [cpCommission, setCpCommission] = useState("0");
  const [cpClientFee, setCpClientFee] = useState("0");
  const [cpActive, setCpActive] = useState(true);

  // مودال حساب بانکی
  const [bankModalOpen, setBankModalOpen] = useState(false);
  const [editingBank, setEditingBank] = useState<BankAccountItem | null>(null);
  const [bankName, setBankName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [iban, setIban] = useState("");
  const [bankActive, setBankActive] = useState(true);

  // مودال کارت‌خوان
  const [posModalOpen, setPosModalOpen] = useState(false);
  const [editingPos, setEditingPos] = useState<TerminalItem | null>(null);
  const [posName, setPosName] = useState("");
  const [posBankId, setPosBankId] = useState("");
  const [posType, setPosType] = useState("POS");
  const [posCode, setPosCode] = useState("");
  const [posActive, setPosActive] = useState(true);

  async function handleCopyValue(copyId: string, rawValue: string, label: string) {
    if (!rawValue) return;
    try {
      await navigator.clipboard.writeText(rawValue);
      setCopiedKey(copyId);
      toast.success(`${label} کپی شد.`);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === copyId ? null : prev));
      }, 1800);
    } catch {
      toast.error("امکان کپی کردن در کلیپ‌بورد وجود ندارد.");
    }
  }

  function openCreditModal(item?: CreditProviderItem) {
    if (item) {
      setEditingCredit(item);
      setCpTitle(item.title);
      setCpCommission(String(item.commissionPercent));
      setCpClientFee(String(item.clientFeePercent));
      setCpActive(item.isActive);
    } else {
      setEditingCredit(null);
      setCpTitle("");
      setCpCommission("7");
      setCpClientFee("5");
      setCpActive(true);
    }
    setCreditModalOpen(true);
  }

  function handleSaveCredit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await upsertCreditProviderAction({
        id: editingCredit?.id,
        title: cpTitle,
        commissionPercent: parseFloat(cpCommission) || 0,
        clientFeePercent: parseFloat(cpClientFee) || 0,
        isActive: cpActive,
      });
      if (!res.success) {
        toast.error(res.error || "خطا در ذخیره سرویس اعتباری");
        return;
      }
      toast.success("تنظیمات سرویس اعتباری ذخیره شد.");
      setCreditModalOpen(false);
      router.refresh();
    });
  }

  function openBankModal(item?: BankAccountItem) {
    if (item) {
      setEditingBank(item);
      setBankName(item.bankName);
      setOwnerName(item.ownerName);
      setAccountNumber(item.accountNumber);
      setCardNumber(item.cardNumber || "");
      setIban(item.iban || "");
      setBankActive(item.isActive);
    } else {
      setEditingBank(null);
      setBankName("");
      setOwnerName("");
      setAccountNumber("");
      setCardNumber("");
      setIban("");
      setBankActive(true);
    }
    setBankModalOpen(true);
  }

  function handleSaveBank(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await upsertBankAccountAction({
        id: editingBank?.id,
        bankName,
        ownerName,
        accountNumber,
        cardNumber,
        iban,
        isActive: bankActive,
      });
      if (!res.success) {
        toast.error(res.error || "خطا در ذخیره حساب بانکی");
        return;
      }
      toast.success("حساب بانکی با موفقیت ذخیره شد.");
      setBankModalOpen(false);
      router.refresh();
    });
  }

  function openPosModal(item?: TerminalItem) {
    if (bankAccounts.length === 0) {
      toast.error("ابتدا حداقل یک حساب بانکی تعریف کنید.");
      return;
    }
    if (item) {
      setEditingPos(item);
      setPosName(item.name);
      setPosBankId(item.bankAccountId);
      setPosType(item.type);
      setPosCode(item.terminalCode || "");
      setPosActive(item.isActive);
    } else {
      setEditingPos(null);
      setPosName("");
      setPosBankId(bankAccounts[0]?.id || "");
      setPosType("POS");
      setPosCode("");
      setPosActive(true);
    }
    setPosModalOpen(true);
  }

  function handleSavePos(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await upsertPaymentTerminalAction({
        id: editingPos?.id,
        bankAccountId: posBankId,
        name: posName,
        type: posType,
        terminalCode: posCode,
        isActive: posActive,
      });
      if (!res.success) {
        toast.error(res.error || "خطا در ذخیره دستگاه کارت‌خوان");
        return;
      }
      toast.success("دستگاه کارت‌خوان ذخیره شد.");
      setPosModalOpen(false);
      router.refresh();
    });
  }

  function handleConfirmDelete() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    startTransition(async () => {
      let res: { success: boolean; error?: string; message?: string };
      if (target.kind === "credit") {
        res = await deleteCreditProviderAction(target.id);
      } else if (target.kind === "bank") {
        res = await deleteBankAccountAction(target.id);
      } else {
        res = await deletePaymentTerminalAction(target.id);
      }

      if (!res.success) {
        toast.error(res.error || "خطا در حذف مورد انتخاب‌شده.");
        return;
      }
      toast.success(res.message || "مورد انتخاب‌شده با موفقیت حذف شد.");
      setDeleteTarget(null);
      router.refresh();
    });
  }

  const parsedModalClientFee = Math.max(
    0,
    Math.min(100, parseFloat(cpClientFee) || 0)
  );
  const parsedModalCommission = Math.max(
    0,
    Math.min(100, parseFloat(cpCommission) || 0)
  );
  const modalClinicShare = Math.max(
    0,
    Number((parsedModalCommission - parsedModalClientFee).toFixed(2))
  );

  return (
    <div className="space-y-6 p-4 md:p-0" dir="rtl">
      {/* هدر صفحه */}
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
          تنظیمات مالی، درگاه‌ها و سرویس‌های اعتباری
        </h1>
        <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
          مدیریت حساب‌های بانکی کلینیک، دستگاه‌های کارت‌خوان (POS) و درصد کارمزد سرویس‌های خرید اعتباری (اسنپ‌پی، دیجی‌پی، تارا و...)
        </p>
      </div>

      <Tabs defaultValue="credit" dir="rtl" className="space-y-5">
        <div className="no-scrollbar w-full overflow-x-auto">
          <TabsList className="flex h-auto w-max min-w-full flex-nowrap items-center gap-1.5 rounded-xl border border-border/70 bg-muted/40 p-1 sm:grid sm:w-full sm:max-w-2xl sm:grid-cols-3 sm:gap-1 [&_[data-slot=tabs-indicator]]:hidden">
            <TabsTrigger
              value="credit"
              className="h-9 shrink-0 gap-1.5 whitespace-nowrap rounded-lg px-4 text-xs font-medium data-[active]:bg-primary data-[active]:font-semibold data-[active]:text-primary-foreground data-[active]:shadow-xs"
            >
              <Percent className="size-3.5 shrink-0" />
              <span>سرویس‌های اعتباری</span>
            </TabsTrigger>
            <TabsTrigger
              value="banks"
              className="h-9 shrink-0 gap-1.5 whitespace-nowrap rounded-lg px-4 text-xs font-medium data-[active]:bg-primary data-[active]:font-semibold data-[active]:text-primary-foreground data-[active]:shadow-xs"
            >
              <Landmark className="size-3.5 shrink-0" />
              <span>حساب‌های بانکی</span>
            </TabsTrigger>
            <TabsTrigger
              value="terminals"
              className="h-9 shrink-0 gap-1.5 whitespace-nowrap rounded-lg px-4 text-xs font-medium data-[active]:bg-primary data-[active]:font-semibold data-[active]:text-primary-foreground data-[active]:shadow-xs"
            >
              <CreditCard className="size-3.5 shrink-0" />
              <span>دستگاه‌های کارت‌خوان</span>
            </TabsTrigger>
          </TabsList>
        </div>

        {/* تب ۱: سرویس‌های اعتباری */}
        <TabsContent value="credit" className="space-y-4">
          <div className="flex flex-col gap-3 rounded-xl border border-border/80 bg-card p-4 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-0.5">
              <h2 className="text-sm font-bold text-foreground">
                تعرفه و کارمزد سرویس‌های اعتباری (BNPL / اقساطی)
              </h2>
              <p className="text-xs leading-relaxed text-muted-foreground">
                درصد کارمزد دریافتی از مراجع هنگام ثبت فاکتور اعتباری به صورت خودکار به مبلغ فاکتور اضافه می‌شود.
              </p>
            </div>
            <Button
              size="sm"
              className="w-full shrink-0 sm:w-auto"
              onClick={() => openCreditModal()}
            >
              <Plus className="ml-1.5 size-4" />
              افزودن سرویس اعتباری
            </Button>
          </div>

          {creditProviders.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card px-4 py-14 text-center">
              <div className="mb-3 flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <Percent className="size-5" />
              </div>
              <p className="text-sm font-semibold text-foreground">
                هنوز سرویس اعتباری تعریف نشده است
              </p>
              <p className="mt-1 max-w-md text-xs text-muted-foreground">
                سرویس‌هایی مانند اسنپ‌پی، دیجی‌پی یا تارا را به همراه درصد کارمزد تعریف کنید تا در فاکتورها لحاظ شوند.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={() => openCreditModal()}
              >
                <Plus className="ml-1.5 size-4" />
                ایجاد اولین سرویس اعتباری
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {creditProviders.map((cp) => {
                const totalCommission = Math.max(0, cp.commissionPercent);
                const clientShare = Math.max(0, cp.clientFeePercent);
                const clinicShare = Math.max(
                  0,
                  Number((totalCommission - clientShare).toFixed(2))
                );

                const clientPercent =
                  totalCommission > 0
                    ? Math.max(
                        0,
                        Math.min(100, (clientShare / totalCommission) * 100)
                      )
                    : 0;
                const clinicPercent =
                  totalCommission > 0 ? Math.max(0, 100 - clientPercent) : 0;

                return (
                  <div
                    key={cp.id}
                    className={cn(
                      "flex flex-col justify-between rounded-xl border border-border/80 bg-card p-4 shadow-2xs transition-colors hover:border-border",
                      !cp.isActive && "opacity-75"
                    )}
                  >
                    <div className="space-y-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/12 text-primary">
                            <Percent className="size-4" />
                          </span>
                          <h3 className="text-sm font-bold text-foreground">
                            {cp.title}
                          </h3>
                        </div>
                        <Badge
                          variant={cp.isActive ? "default" : "secondary"}
                          className="gap-1 text-[11px]"
                        >
                          {cp.isActive ? (
                            <>
                              <CheckCircle2 className="size-3" />
                              فعال
                            </>
                          ) : (
                            <>
                              <XCircle className="size-3" />
                              غیرفعال
                            </>
                          )}
                        </Badge>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex h-2 w-full overflow-hidden rounded-full bg-muted">
                          {totalCommission > 0 && (
                            <>
                              <div
                                className="h-full bg-primary transition-all duration-200"
                                style={{ width: `${clientPercent}%` }}
                              />
                              <div
                                className="h-full bg-muted-foreground/50 transition-all duration-200"
                                style={{ width: `${clinicPercent}%` }}
                              />
                            </>
                          )}
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                          <span className="inline-flex items-center gap-1">
                            <span className="size-2 rounded-full bg-primary" />
                            سهم مراجع
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <span className="size-2 rounded-full bg-muted-foreground/50" />
                            سهم کلینیک
                          </span>
                        </div>
                      </div>

                      <div className="space-y-2 rounded-lg border border-border/60 bg-muted/35 p-3 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground">
                            کل کارمزد سرویس:
                          </span>
                          <strong
                            dir="ltr"
                            className="font-mono tabular-nums text-foreground"
                          >
                            {totalCommission.toLocaleString("fa-IR")}%
                          </strong>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground">
                            دریافتی از مراجع:
                          </span>
                          <strong
                            dir="ltr"
                            className="font-mono tabular-nums text-primary"
                          >
                            +{clientShare.toLocaleString("fa-IR")}%
                          </strong>
                        </div>
                        <div className="flex items-center justify-between border-t border-border/60 pt-2">
                          <span className="text-muted-foreground">
                            تقبل‌شده توسط کلینیک:
                          </span>
                          <span
                            dir="ltr"
                            className="font-mono font-medium tabular-nums text-foreground"
                          >
                            {clinicShare.toLocaleString("fa-IR")}%
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-end gap-1.5 border-t border-border/70 pt-3">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-8 text-xs"
                        onClick={() => openCreditModal(cp)}
                      >
                        <Pencil className="ml-1 size-3.5" />
                        ویرایش
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-8 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                        onClick={() =>
                          setDeleteTarget({
                            kind: "credit",
                            id: cp.id,
                            title: cp.title,
                          })
                        }
                      >
                        <Trash2 className="ml-1 size-3.5" />
                        حذف
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* تب ۲: حساب‌های بانکی */}
        <TabsContent value="banks" className="space-y-4">
          <div className="flex flex-col gap-3 rounded-xl border border-border/80 bg-card p-4 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-0.5">
              <h2 className="text-sm font-bold text-foreground">
                حساب‌های بانکی کلینیک
              </h2>
              <p className="text-xs leading-relaxed text-muted-foreground">
                حساب‌های بانکی جهت اتصال به دستگاه‌های کارت‌خوان و واریز کارت‌به‌کارت
              </p>
            </div>
            <Button
              size="sm"
              className="w-full shrink-0 sm:w-auto"
              onClick={() => openBankModal()}
            >
              <Plus className="ml-1.5 size-4" />
              افزودن حساب بانکی
            </Button>
          </div>

          {bankAccounts.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card px-4 py-14 text-center">
              <div className="mb-3 flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <Landmark className="size-5" />
              </div>
              <p className="text-sm font-semibold text-foreground">
                هنوز حساب بانکی ثبت نشده است
              </p>
              <p className="mt-1 max-w-md text-xs text-muted-foreground">
                برای ثبت کارت‌خوان و دریافت‌های کارت‌به‌کارت، حداقل یک حساب بانکی ایجاد کنید.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={() => openBankModal()}
              >
                <Plus className="ml-1.5 size-4" />
                افزودن حساب بانکی
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {bankAccounts.map((bank) => {
                const displayBankName = resolveDetectedBankName({
                  fallbackName: bank.bankName,
                  cardNumber: bank.cardNumber,
                  iban: bank.iban,
                });

                return (
                  <div
                    key={bank.id}
                    className={cn(
                      "flex flex-col justify-between overflow-hidden rounded-xl border border-border/80 bg-card shadow-2xs transition-colors hover:border-primary/40",
                      !bank.isActive && "opacity-75"
                    )}
                  >
                    <div className="space-y-3 p-4 text-xs">
                      <div className="flex items-center justify-between gap-2 rounded-xl border border-border/60 bg-muted/35 p-3">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
                            <Landmark className="size-4" />
                          </span>
                          <div className="min-w-0">
                            <div className="truncate text-sm font-bold text-foreground">
                              {displayBankName}
                            </div>
                            <div className="truncate text-[11px] text-muted-foreground">
                              {bank.ownerName}
                            </div>
                          </div>
                        </div>
                        <Badge
                          variant={bank.isActive ? "default" : "secondary"}
                          className="shrink-0"
                        >
                          {bank.isActive ? "فعال" : "غیرفعال"}
                        </Badge>
                      </div>

                      <div className="space-y-2 rounded-lg border border-border/60 bg-muted/25 p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-muted-foreground">
                            شماره حساب:
                          </span>
                          <div className="flex items-center gap-1">
                            <span
                              dir="ltr"
                              className="font-mono tabular-nums text-foreground"
                            >
                              {bank.accountNumber}
                            </span>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-xs"
                              className="size-6"
                              aria-label="کپی شماره حساب"
                              onClick={() =>
                                void handleCopyValue(
                                  `acc-${bank.id}`,
                                  bank.accountNumber,
                                  "شماره حساب"
                                )
                              }
                            >
                              {copiedKey === `acc-${bank.id}` ? (
                                <Check className="size-3 text-primary" />
                              ) : (
                                <Copy className="size-3 text-muted-foreground" />
                              )}
                            </Button>
                          </div>
                        </div>

                        {bank.cardNumber && (
                          <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-2">
                            <span className="text-muted-foreground">
                              شماره کارت:
                            </span>
                            <div className="flex items-center gap-1">
                              <span
                                dir="ltr"
                                className="font-mono font-medium tabular-nums text-foreground"
                              >
                                {bank.cardNumber}
                              </span>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                className="size-6"
                                aria-label="کپی شماره کارت"
                                onClick={() =>
                                  void handleCopyValue(
                                    `card-${bank.id}`,
                                    bank.cardNumber!,
                                    "شماره کارت"
                                  )
                                }
                              >
                                {copiedKey === `card-${bank.id}` ? (
                                  <Check className="size-3 text-primary" />
                                ) : (
                                  <Copy className="size-3 text-muted-foreground" />
                                )}
                              </Button>
                            </div>
                          </div>
                        )}

                        {bank.iban && (
                          <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-2">
                            <span className="shrink-0 text-muted-foreground">
                              شبا:
                            </span>
                            <div className="flex min-w-0 items-center gap-1">
                              <span
                                dir="ltr"
                                className="truncate font-mono text-[11px] tabular-nums text-foreground"
                              >
                                {bank.iban}
                              </span>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                className="size-6 shrink-0"
                                aria-label="کپی شماره شبا"
                                onClick={() =>
                                  void handleCopyValue(
                                    `iban-${bank.id}`,
                                    bank.iban!,
                                    "شماره شبا"
                                  )
                                }
                              >
                                {copiedKey === `iban-${bank.id}` ? (
                                  <Check className="size-3 text-primary" />
                                ) : (
                                  <Copy className="size-3 text-muted-foreground" />
                                )}
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-1.5 border-t border-border/70 bg-muted/15 px-4 py-2.5">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-8 text-xs"
                        onClick={() => openBankModal(bank)}
                      >
                        <Pencil className="ml-1 size-3.5" />
                        ویرایش
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-8 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                        onClick={() =>
                          setDeleteTarget({
                            kind: "bank",
                            id: bank.id,
                            title: `${displayBankName} (${bank.ownerName})`,
                          })
                        }
                      >
                        <Trash2 className="ml-1 size-3.5" />
                        حذف
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* تب ۳: دستگاه‌های کارت‌خوان */}
        <TabsContent value="terminals" className="space-y-4">
          <div className="flex flex-col gap-3 rounded-xl border border-border/80 bg-card p-4 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-0.5">
              <h2 className="text-sm font-bold text-foreground">
                دستگاه‌های کارت‌خوان (POS)
              </h2>
              <p className="text-xs leading-relaxed text-muted-foreground">
                تعریف دستگاه‌های پوز متصل به حساب‌های بانکی برای ثبت دقیق واریزی‌ها
              </p>
            </div>
            <Button
              size="sm"
              className="w-full shrink-0 sm:w-auto"
              onClick={() => openPosModal()}
            >
              <Plus className="ml-1.5 size-4" />
              افزودن کارت‌خوان
            </Button>
          </div>

          {terminals.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card px-4 py-14 text-center">
              <div className="mb-3 flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <CreditCard className="size-5" />
              </div>
              <p className="text-sm font-semibold text-foreground">
                هنوز کارت‌خوانی ثبت نشده است
              </p>
              <p className="mt-1 max-w-md text-xs text-muted-foreground">
                دستگاه‌های کارت‌خوان پذیرش را به حساب بانکی مرتبط متصل کنید.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={() => openPosModal()}
              >
                <Plus className="ml-1.5 size-4" />
                افزودن کارت‌خوان
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {terminals.map((pos) => (
                <div
                  key={pos.id}
                  className={cn(
                    "flex flex-col justify-between rounded-xl border border-border/80 bg-card p-4 shadow-2xs transition-colors hover:border-border",
                    !pos.isActive && "opacity-75"
                  )}
                >
                  <div className="space-y-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/12 text-primary">
                          <CreditCard className="size-4" />
                        </span>
                        <span className="text-sm font-bold text-foreground">
                          {pos.name}
                        </span>
                      </div>
                      <Badge variant={pos.isActive ? "default" : "secondary"}>
                        {pos.isActive ? "فعال" : "غیرفعال"}
                      </Badge>
                    </div>

                    <div className="space-y-2 rounded-lg border border-border/60 bg-muted/35 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-muted-foreground">حساب متصل:</span>
                        <strong className="font-semibold text-foreground">
                          {pos.bankName}
                        </strong>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-muted-foreground">نوع دستگاه:</span>
                        <span className="text-foreground">
                          {getTerminalTypeLabel(pos.type)}
                        </span>
                      </div>
                      {pos.terminalCode && (
                        <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-2">
                          <span className="text-muted-foreground">
                            کد ترمینال:
                          </span>
                          <span
                            dir="ltr"
                            className="font-mono tabular-nums text-foreground"
                          >
                            {pos.terminalCode}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-end gap-1.5 border-t border-border/70 pt-3">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-8 text-xs"
                      onClick={() => openPosModal(pos)}
                    >
                      <Pencil className="ml-1 size-3.5" />
                      ویرایش
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-8 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                      onClick={() =>
                        setDeleteTarget({
                          kind: "terminal",
                          id: pos.id,
                          title: pos.name,
                        })
                      }
                    >
                      <Trash2 className="ml-1 size-3.5" />
                      حذف
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* ========================================== */}
      {/* مودال افزودن/ویرایش سرویس اعتباری */}
      {/* ========================================== */}
      <ResponsiveDialog
        open={creditModalOpen}
        onOpenChange={setCreditModalOpen}
        drawerPosition="bottom"
      >
        <ResponsiveDialogTrigger
          aria-hidden="true"
          className="sr-only"
          tabIndex={-1}
        />
        <ResponsiveDialogContent className="sm:max-w-md">
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>
              {editingCredit
                ? "ویرایش سرویس اعتباری"
                : "تعریف سرویس اعتباری جدید"}
            </ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              درصد کارمزد کل سرویس و درصدی که از مراجع دریافت می‌شود را مشخص کنید.
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>

          <form onSubmit={handleSaveCredit} className="contents">
            <ResponsiveDialogPanel className="no-scrollbar max-h-[70vh] overflow-y-auto pt-2">
              <div className="px-4 pb-2 sm:px-5">
                <FieldGroup>
                  <Field>
                    <FieldLabel htmlFor="cp-title">
                      نام سرویس اعتباری *
                    </FieldLabel>
                    <Input
                      id="cp-title"
                      placeholder="مثلاً: اسنپ‌پی، دیجی‌پی، تارا..."
                      value={cpTitle}
                      onChange={(e) => setCpTitle(e.target.value)}
                      required
                    />
                  </Field>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field>
                      <FieldLabel htmlFor="cp-commission">
                        درصد کل کارمزد سرویس (%)
                      </FieldLabel>
                      <Input
                        id="cp-commission"
                        type="number"
                        step="0.1"
                        min="0"
                        max="100"
                        dir="ltr"
                        className="font-mono tabular-nums"
                        value={cpCommission}
                        onChange={(e) => setCpCommission(e.target.value)}
                      />
                    </Field>

                    <Field>
                      <FieldLabel htmlFor="cp-client-fee">
                        درصد دریافتی از مراجع (%)
                      </FieldLabel>
                      <Input
                        id="cp-client-fee"
                        type="number"
                        step="0.1"
                        min="0"
                        max="100"
                        dir="ltr"
                        className="font-mono tabular-nums"
                        value={cpClientFee}
                        onChange={(e) => setCpClientFee(e.target.value)}
                      />
                    </Field>
                  </div>

                  <div className="space-y-1.5 rounded-xl border border-border/70 bg-muted/40 p-3 text-xs">
                    <div className="flex items-center justify-between font-semibold text-foreground">
                      <span className="inline-flex items-center gap-1.5">
                        <Calculator className="size-3.5 text-primary" />
                        پیش‌نمایش نمونه (مانده ۱۰,۰۰۰,۰۰۰ تومان)
                      </span>
                      <span
                        dir="ltr"
                        className="font-mono tabular-nums text-muted-foreground"
                      >
                        سهم کلینیک: {modalClinicShare.toLocaleString("fa-IR")}%
                      </span>
                    </div>
                    <p className="leading-relaxed text-muted-foreground">
                      مبلغ اضافه‌شونده به فاکتور مراجع با{" "}
                      <strong className="font-mono tabular-nums text-foreground">
                        {parsedModalClientFee.toLocaleString("fa-IR")}%
                      </strong>{" "}
                      معادل{" "}
                      <strong className="font-mono tabular-nums text-primary">
                        {Math.round(
                          (10_000_000 * parsedModalClientFee) / 100
                        ).toLocaleString("fa-IR")}{" "}
                        تومان
                      </strong>{" "}
                      خواهد بود.
                    </p>
                  </div>

                  <Field
                    orientation="horizontal"
                    className="justify-between rounded-xl border border-border/80 p-3"
                  >
                    <FieldContent>
                      <FieldLabel
                        htmlFor="cp-active"
                        className="cursor-pointer text-xs font-medium"
                      >
                        سرویس فعال باشد
                      </FieldLabel>
                      <FieldDescription className="text-[11px]">
                        در ویزارد صدور فاکتور نمایش داده شود
                      </FieldDescription>
                    </FieldContent>
                    <Switch
                      id="cp-active"
                      checked={cpActive}
                      onCheckedChange={setCpActive}
                    />
                  </Field>
                </FieldGroup>
              </div>
            </ResponsiveDialogPanel>

            <ResponsiveDialogFooter className="gap-2">
              <Button
                type="submit"
                disabled={isPending}
                className="w-full sm:w-auto"
              >
                {isPending && <Loader2 className="ml-2 size-4 animate-spin" />}
                {isPending ? "در حال ذخیره..." : "ذخیره سرویس"}
              </Button>
              <ResponsiveDialogDesktopOnly>
                <ResponsiveDialogClose
                  render={
                    <Button type="button" variant="outline">
                      انصراف
                    </Button>
                  }
                />
              </ResponsiveDialogDesktopOnly>
            </ResponsiveDialogFooter>
          </form>
        </ResponsiveDialogContent>
      </ResponsiveDialog>

      {/* ========================================== */}
      {/* مودال حساب بانکی با CardNumberInput و ShabaInput */}
      {/* ========================================== */}
      <ResponsiveDialog
        open={bankModalOpen}
        onOpenChange={setBankModalOpen}
        drawerPosition="bottom"
      >
        <ResponsiveDialogTrigger
          aria-hidden="true"
          className="sr-only"
          tabIndex={-1}
        />
        <ResponsiveDialogContent className="sm:max-w-md">
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>
              {editingBank ? "ویرایش حساب بانکی" : "افزودن حساب بانکی"}
            </ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              اطلاعات حساب بانکی، شماره کارت و شماره شبا را با تشخیص خودکار بانک وارد کنید.
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>

          <form onSubmit={handleSaveBank} className="contents">
            <ResponsiveDialogPanel className="no-scrollbar max-h-[70vh] overflow-y-auto pt-2">
              <div className="px-4 pb-2 sm:px-5">
                <FieldGroup>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field>
                      <FieldLabel htmlFor="bank-name">نام بانک *</FieldLabel>
                      <Input
                        id="bank-name"
                        placeholder="مثلاً: بانک ملت"
                        value={bankName}
                        onChange={(e) => setBankName(e.target.value)}
                        required
                      />
                    </Field>

                    <Field>
                      <FieldLabel htmlFor="bank-owner">
                        نام صاحب حساب *
                      </FieldLabel>
                      <Input
                        id="bank-owner"
                        value={ownerName}
                        onChange={(e) => setOwnerName(e.target.value)}
                        required
                      />
                    </Field>
                  </div>

                  <Field>
                    <FieldLabel htmlFor="bank-account-number">
                      شماره حساب *
                    </FieldLabel>
                    <Input
                      id="bank-account-number"
                      dir="ltr"
                      className="font-mono tabular-nums"
                      value={accountNumber}
                      onChange={(e) => setAccountNumber(e.target.value)}
                      required
                    />
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="bank-card-number">
                      شماره کارت (اختیاری)
                    </FieldLabel>
                    <CardNumberInput
                      id="bank-card-number"
                      value={cardNumber}
                      onValueChange={(nextCard: string) => {
                        setCardNumber(nextCard);
                        const detected = getIranianBankByCardNumber(nextCard);
                        if (detected?.name && !bankName.trim()) {
                          setBankName(detected.name);
                        }
                      }}
                    />
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="bank-iban">
                      شماره شبا (اختیاری)
                    </FieldLabel>
                    <ShabaInput
                      id="bank-iban"
                      value={iban}
                      onValueChange={(nextIban: string) => {
                        setIban(nextIban);
                        const detected = getIranianBankByShaba(nextIban);
                        if (detected?.name && !bankName.trim()) {
                          setBankName(detected.name);
                        }
                      }}
                    />
                  </Field>

                  <Field
                    orientation="horizontal"
                    className="justify-between rounded-xl border border-border/80 p-3"
                  >
                    <FieldContent>
                      <FieldLabel
                        htmlFor="bank-active"
                        className="cursor-pointer text-xs font-medium"
                      >
                        حساب فعال باشد
                      </FieldLabel>
                      <FieldDescription className="text-[11px]">
                        امکان انتخاب در واریزهای کارت‌به‌کارت
                      </FieldDescription>
                    </FieldContent>
                    <Switch
                      id="bank-active"
                      checked={bankActive}
                      onCheckedChange={setBankActive}
                    />
                  </Field>
                </FieldGroup>
              </div>
            </ResponsiveDialogPanel>

            <ResponsiveDialogFooter className="gap-2">
              <Button
                type="submit"
                disabled={isPending}
                className="w-full sm:w-auto"
              >
                {isPending && <Loader2 className="ml-2 size-4 animate-spin" />}
                {isPending ? "در حال ذخیره..." : "ذخیره حساب بانکی"}
              </Button>
              <ResponsiveDialogDesktopOnly>
                <ResponsiveDialogClose
                  render={
                    <Button type="button" variant="outline">
                      انصراف
                    </Button>
                  }
                />
              </ResponsiveDialogDesktopOnly>
            </ResponsiveDialogFooter>
          </form>
        </ResponsiveDialogContent>
      </ResponsiveDialog>

      {/* ========================================== */}
      {/* مودال دستگاه کارت‌خوان */}
      {/* ========================================== */}
      <ResponsiveDialog
        open={posModalOpen}
        onOpenChange={setPosModalOpen}
        drawerPosition="bottom"
      >
        <ResponsiveDialogTrigger
          aria-hidden="true"
          className="sr-only"
          tabIndex={-1}
        />
        <ResponsiveDialogContent className="sm:max-w-md">
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>
              {editingPos ? "ویرایش کارت‌خوان" : "افزودن دستگاه کارت‌خوان"}
            </ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              مشخصات دستگاه کارت‌خوان و حساب بانکی متصل به آن را تعیین کنید.
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>

          <form onSubmit={handleSavePos} className="contents">
            <ResponsiveDialogPanel className="no-scrollbar max-h-[70vh] overflow-y-auto pt-2">
              <div className="px-4 pb-2 sm:px-5">
                <FieldGroup>
                  <Field>
                    <FieldLabel htmlFor="pos-name">
                      عنوان دستگاه کارت‌خوان *
                    </FieldLabel>
                    <Input
                      id="pos-name"
                      placeholder="مثلاً: کارت‌خوان پذیرش ۱"
                      value={posName}
                      onChange={(e) => setPosName(e.target.value)}
                      required
                    />
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="pos-bank">
                      حساب بانکی متصل *
                    </FieldLabel>
                    <Select
                      value={posBankId}
                      items={bankAccounts.map((b) => ({
                        value: b.id,
                        label: `${resolveDetectedBankName({
                          fallbackName: b.bankName,
                          cardNumber: b.cardNumber,
                          iban: b.iban,
                        })} (${b.ownerName})`,
                      }))}
                      onValueChange={(v) => setPosBankId(v || "")}
                    >
                      <SelectTrigger id="pos-bank" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {bankAccounts.map((b) => (
                          <SelectItem key={b.id} value={b.id}>
                            {resolveDetectedBankName({
                              fallbackName: b.bankName,
                              cardNumber: b.cardNumber,
                              iban: b.iban,
                            })}{" "}
                            ({b.ownerName})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field>
                      <FieldLabel htmlFor="pos-type">نوع دستگاه</FieldLabel>
                      <Select
                        value={posType}
                        items={TERMINAL_TYPE_OPTIONS}
                        onValueChange={(v) => setPosType(v || "POS")}
                      >
                        <SelectTrigger id="pos-type" className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {TERMINAL_TYPE_OPTIONS.map((t) => (
                            <SelectItem key={t.value} value={t.value}>
                              {t.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>

                    <Field>
                      <FieldLabel htmlFor="pos-code">
                        شماره ترمینال (اختیاری)
                      </FieldLabel>
                      <Input
                        id="pos-code"
                        dir="ltr"
                        className="font-mono tabular-nums"
                        value={posCode}
                        onChange={(e) => setPosCode(e.target.value)}
                      />
                    </Field>
                  </div>

                  <Field
                    orientation="horizontal"
                    className="justify-between rounded-xl border border-border/80 p-3"
                  >
                    <FieldContent>
                      <FieldLabel
                        htmlFor="pos-active"
                        className="cursor-pointer text-xs font-medium"
                      >
                        دستگاه فعال باشد
                      </FieldLabel>
                      <FieldDescription className="text-[11px]">
                        در فرم تسویه و صدور فاکتور نمایش داده شود
                      </FieldDescription>
                    </FieldContent>
                    <Switch
                      id="pos-active"
                      checked={posActive}
                      onCheckedChange={setPosActive}
                    />
                  </Field>
                </FieldGroup>
              </div>
            </ResponsiveDialogPanel>

            <ResponsiveDialogFooter className="gap-2">
              <Button
                type="submit"
                disabled={isPending}
                className="w-full sm:w-auto"
              >
                {isPending && <Loader2 className="ml-2 size-4 animate-spin" />}
                {isPending ? "در حال ذخیره..." : "ذخیره کارت‌خوان"}
              </Button>
              <ResponsiveDialogDesktopOnly>
                <ResponsiveDialogClose
                  render={
                    <Button type="button" variant="outline">
                      انصراف
                    </Button>
                  }
                />
              </ResponsiveDialogDesktopOnly>
            </ResponsiveDialogFooter>
          </form>
        </ResponsiveDialogContent>
      </ResponsiveDialog>

      {/* ========================================== */}
      {/* مودال تایید حذف */}
      {/* ========================================== */}
      <ResponsiveDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !isPending && !open && setDeleteTarget(null)}
        drawerPosition="bottom"
      >
        <ResponsiveDialogTrigger
          aria-hidden="true"
          className="sr-only"
          tabIndex={-1}
        />
        <ResponsiveDialogContent className="sm:max-w-md">
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>تایید حذف مورد انتخاب‌شده</ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              آیا از حذف{" "}
              <strong className="text-foreground">«{deleteTarget?.title}»</strong>{" "}
              مطمئن هستید؟ در صورت داشتن سابقه تراکنش، ممکن است به جای حذف، غیرفعال شود.
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>

          <ResponsiveDialogPanel className="no-scrollbar py-1">
            <div className="px-4 sm:px-5" />
          </ResponsiveDialogPanel>

          <ResponsiveDialogFooter className="gap-2">
            <Button
              type="button"
              variant="destructive"
              disabled={isPending}
              className="w-full sm:w-auto"
              onClick={handleConfirmDelete}
            >
              {isPending && <Loader2 className="ml-2 size-4 animate-spin" />}
              {isPending ? "در حال حذف..." : "تایید و حذف"}
            </Button>
            <ResponsiveDialogDesktopOnly>
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={() => setDeleteTarget(null)}
              >
                انصراف
              </Button>
            </ResponsiveDialogDesktopOnly>
          </ResponsiveDialogFooter>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </div>
  );
}
