// components/clinic-dashboard/clients/client-wallet-client.tsx
"use client";

import { useState, useMemo, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Wallet,
  ArrowDownCircle,
  ArrowUpCircle,
  Hash,
  Plus,
  Pencil,
  Trash2,
  AlertTriangle,
  Coins,
  Receipt,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  ResponsiveDialogDescription,
  ResponsiveDialogPanel,
  ResponsiveDialogFooter,
  ResponsiveDialogDesktopOnly,
} from "@/components/ui/responsive-dialog";
import { PriceInput } from "@/components/ui/price-input";
import { toastManager } from "@/components/ui/toast";
import { formatJalali } from "@/lib/localization/jalali";
import {
  createWalletTransactionAction,
  updateWalletTransactionAction,
  deleteWalletTransactionAction,
} from "@/app/clinic-dashboard/(dashboard)/clients/actions";

interface WalletTxItem {
  id: string;
  type: string;
  source: string;
  amount: number;
  paymentMethod: string | null;
  terminalId: string | null;
  invoiceId: string | null;
  invoiceNumber: number | null;
  description: string | null;
  createdAt: string;
}

interface ClientWalletClientProps {
  client: {
    id: string;
    fullName: string;
    walletBalance: number;
  };
  stats: {
    totalDeposits: number;
    totalOutflows: number;
    count: number;
  };
  transactions: WalletTxItem[];
  terminals: { value: string; label: string }[];
  canManageFinance: boolean;
}

const PAYMENT_METHODS = [
  { value: "POS", label: "کارت‌خوان (POS)" },
  { value: "CASH", label: "نقدی" },
  { value: "CARD_TO_CARD", label: "کارت به کارت" },
];

function isLinkedToInvoiceOrCashback(tx: WalletTxItem) {
  return (
    Boolean(tx.invoiceId) ||
    tx.source === "CASHBACK" ||
    tx.source === "CASHBACK_REVERSAL" ||
    tx.source === "DEPOSIT" ||
    tx.source === "INVOICE_PAYMENT" ||
    tx.type === "CASHBACK" ||
    tx.type === "CASHBACK_REVERSAL"
  );
}

export function ClientWalletClient({
  client,
  stats,
  transactions,
  terminals,
  canManageFinance,
}: ClientWalletClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [filter, setFilter] = useState<"ALL" | "DEPOSIT" | "OUTFLOW">("ALL");

  // مودال افزودن
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [txType, setTxType] = useState<"DEPOSIT" | "REFUND">("DEPOSIT");
  const [amount, setAmount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState("POS");
  const [terminalId, setTerminalId] = useState(terminals[0]?.value || "NONE");
  const [description, setDescription] = useState("");

  // مودال ویرایش
  const [editingTx, setEditingTx] = useState<WalletTxItem | null>(null);
  const [editAmount, setEditAmount] = useState(0);
  const [editDescription, setEditDescription] = useState("");
  const [editNeedsConfirm, setEditNeedsConfirm] = useState(false);

  // مودال حذف
  const [deletingTx, setDeletingTx] = useState<WalletTxItem | null>(null);

  const filteredTransactions = useMemo(() => {
    if (filter === "ALL") return transactions;
    if (filter === "DEPOSIT") {
      return transactions.filter(
        (t) => t.type === "DEPOSIT" || t.type === "CASHBACK" || t.type === "CREDIT"
      );
    }
    return transactions.filter(
      (t) =>
        t.type === "WITHDRAW" ||
        t.type === "REFUND" ||
        t.type === "DEBIT" ||
        t.type === "CASHBACK_REVERSAL"
    );
  }, [transactions, filter]);

  function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (amount <= 0) {
      toastManager.add({
        type: "error",
        title: "مبلغ نامعتبر",
        description: "لطفاً مبلغ معتبر وارد کنید.",
      });
      return;
    }
    if (!description.trim()) {
      toastManager.add({
        type: "error",
        title: "توضیحات الزامی است",
        description: "لطفاً توضیحات تراکنش را وارد کنید.",
      });
      return;
    }

    startTransition(async () => {
      const res = await createWalletTransactionAction({
        clientId: client.id,
        type: txType,
        amount,
        paymentMethod,
        terminalId:
          paymentMethod === "POS" && terminalId !== "NONE" ? terminalId : null,
        description,
      });

      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا در ثبت تراکنش",
          description: res.error || "خطا در ثبت تراکنش",
        });
        return;
      }

      toastManager.add({
        type: "success",
        title: txType === "DEPOSIT" ? "کیف پول شارژ شد" : "استرداد ثبت شد",
        description:
          txType === "DEPOSIT"
            ? "کیف پول مراجع با موفقیت شارژ شد."
            : "مبلغ با موفقیت از کیف پول مسترد شد.",
      });
      setIsAddOpen(false);
      setAmount(0);
      setDescription("");
      router.refresh();
    });
  }

  function openEditDialog(tx: WalletTxItem) {
    setEditingTx(tx);
    setEditAmount(tx.amount);
    setEditDescription(tx.description || "");
    setEditNeedsConfirm(false);
  }

  function handleUpdateSubmit(forceConfirm: boolean) {
    if (!editingTx) return;
    if (editAmount <= 0) {
      toastManager.add({
        type: "error",
        title: "مبلغ نامعتبر",
        description: "مبلغ تراکنش باید بزرگتر از صفر باشد.",
      });
      return;
    }

    const linked = isLinkedToInvoiceOrCashback(editingTx);
    if (linked && !forceConfirm) {
      setEditNeedsConfirm(true);
      toastManager.add({
        type: "error",
        title: "تراکنش متصل به فاکتور یا کش‌بک",
        description:
          "این تراکنش از طریق فاکتور یا کش‌بک ثبت شده است. برای اصلاح خودکار فاکتور و کیف پول، روی دکمه تایید قطعی کلیک کنید.",
      });
      return;
    }

    startTransition(async () => {
      const res = await updateWalletTransactionAction({
        clientId: client.id,
        transactionId: editingTx.id,
        amount: editAmount,
        description: editDescription,
        forceConfirm,
      });

      if (!res.success) {
        if ("requiresConfirmation" in res && res.requiresConfirmation) {
          setEditNeedsConfirm(true);
        }
        toastManager.add({
          type: "error",
          title: "خطا در ویرایش تراکنش",
          description: res.error || "خطا در ویرایش تراکنش",
        });
        return;
      }

      toastManager.add({
        type: "success",
        title: "تراکنش ویرایش شد",
        description: linked
          ? "تراکنش کیف پول و فاکتور مرتبط با موفقیت اصلاح شدند."
          : "تراکنش کیف پول با موفقیت ویرایش شد.",
      });
      setEditingTx(null);
      setEditNeedsConfirm(false);
      router.refresh();
    });
  }

  function handleDeleteConfirm() {
    if (!deletingTx) return;
    const linked = isLinkedToInvoiceOrCashback(deletingTx);

    startTransition(async () => {
      const res = await deleteWalletTransactionAction({
        clientId: client.id,
        transactionId: deletingTx.id,
        forceConfirm: true,
      });

      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا در حذف تراکنش",
          description: res.error || "خطا در حذف تراکنش",
        });
        return;
      }

      toastManager.add({
        type: "success",
        title: "تراکنش حذف شد",
        description: linked
          ? "تراکنش حذف شد و موجودی کیف پول و فاکتور مرتبط اصلاح گردید."
          : "تراکنش با موفقیت حذف و موجودی کیف پول اصلاح شد.",
      });
      setDeletingTx(null);
      router.refresh();
    });
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 p-4 pb-24 md:p-6">
      {/* کارت بزرگ موجودی کیف پول */}
      <div className="rounded-2xl bg-gradient-to-l from-primary to-primary/85 p-6 text-primary-foreground shadow-md">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-sm opacity-90">
            <Wallet className="size-5" />
            موجودی فعلی کیف پول
          </span>
          <span className="text-xs opacity-75">{client.fullName}</span>
        </div>
        <div className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
          {client.walletBalance.toLocaleString("fa-IR")}{" "}
          <span className="text-base font-normal">تومان</span>
        </div>
      </div>

      {/* کارت‌های آماری */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="flex items-center justify-between rounded-xl border bg-card p-4 shadow-2xs">
          <div>
            <p className="text-xs text-muted-foreground">مجموع واریزی و کش‌بک</p>
            <p className="mt-1 text-lg font-bold text-emerald-600">
              {stats.totalDeposits.toLocaleString("fa-IR")} تومان
            </p>
          </div>
          <ArrowDownCircle className="size-8 text-emerald-500/70" />
        </div>

        <div className="flex items-center justify-between rounded-xl border bg-card p-4 shadow-2xs">
          <div>
            <p className="text-xs text-muted-foreground">مجموع برداشت و استرداد</p>
            <p className="mt-1 text-lg font-bold text-rose-600">
              {stats.totalOutflows.toLocaleString("fa-IR")} تومان
            </p>
          </div>
          <ArrowUpCircle className="size-8 text-rose-500/70" />
        </div>

        <div className="flex items-center justify-between rounded-xl border bg-card p-4 shadow-2xs">
          <div>
            <p className="text-xs text-muted-foreground">تعداد کل تراکنش‌ها</p>
            <p className="mt-1 text-lg font-bold">
              {stats.count.toLocaleString("fa-IR")} مورد
            </p>
          </div>
          <Hash className="size-8 text-primary/60" />
        </div>
      </div>

      {/* تاریخچه تراکنش‌ها */}
      <div className="space-y-4 rounded-xl border bg-card p-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold">تاریخچه تراکنش‌ها</h2>

          <div className="flex items-center gap-1 rounded-lg bg-muted p-1 text-xs">
            {[
              { key: "ALL", label: "همه" },
              { key: "DEPOSIT", label: "واریزی / کش‌بک" },
              { key: "OUTFLOW", label: "برداشت / استرداد" },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key as "ALL" | "DEPOSIT" | "OUTFLOW")}
                className={`rounded-md px-3 py-1.5 font-medium transition-colors ${
                  filter === tab.key
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filteredTransactions.length === 0 ? (
          <div className="py-12 text-center text-sm text-muted-foreground">
            تراکنشی برای نمایش وجود ندارد.
          </div>
        ) : (
          <div className="divide-y">
            {filteredTransactions.map((tx) => {
              const isIncoming =
                tx.type === "DEPOSIT" ||
                tx.type === "CASHBACK" ||
                tx.type === "CREDIT";
              const isCashback =
                tx.type === "CASHBACK" || tx.source === "CASHBACK";

              return (
                <div
                  key={tx.id}
                  className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
                >
                  <div className="flex items-start gap-3">
                    {isIncoming ? (
                      <ArrowDownCircle className="mt-0.5 size-6 shrink-0 text-emerald-600" />
                    ) : (
                      <ArrowUpCircle className="mt-0.5 size-6 shrink-0 text-rose-600" />
                    )}
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-sm font-semibold">
                          {tx.description ||
                            (isIncoming ? "شارژ کیف پول" : "برداشت / استرداد")}
                        </p>
                        {isCashback && (
                          <Badge className="gap-1 bg-emerald-600/15 text-[10px] text-emerald-700 hover:bg-emerald-600/20">
                            <Coins className="size-3" />
                            کش‌بک
                          </Badge>
                        )}
                        {tx.invoiceNumber && (
                          <Badge variant="outline" className="gap-1 text-[10px]">
                            <Receipt className="size-3" />
                            فاکتور #{tx.invoiceNumber}
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {formatJalali(new Date(tx.createdAt))} -{" "}
                        {new Date(tx.createdAt).toLocaleTimeString("fa-IR", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                        {tx.paymentMethod ? ` • ${tx.paymentMethod}` : ""}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 sm:justify-end">
                    <div
                      className={`text-sm font-bold ${
                        isIncoming ? "text-emerald-600" : "text-rose-600"
                      }`}
                    >
                      {isIncoming ? "+" : "-"}
                      {tx.amount.toLocaleString("fa-IR")} تومان
                    </div>

                    {canManageFinance && (
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-8"
                          title="ویرایش تراکنش"
                          onClick={() => openEditDialog(tx)}
                        >
                          <Pencil className="size-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-8 text-destructive hover:bg-destructive/10"
                          title="حذف تراکنش"
                          onClick={() => setDeletingTx(tx)}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* دکمه شناور + */}
      {canManageFinance && (
        <Button
          type="button"
          onClick={() => setIsAddOpen(true)}
          className="fixed bottom-6 left-6 z-40 size-13 rounded-full shadow-lg"
          title="افزودن تراکنش کیف پول"
        >
          <Plus className="size-6" />
        </Button>
      )}

      {/* مودال افزودن تراکنش جدید */}
      <ResponsiveDialog open={isAddOpen} onOpenChange={setIsAddOpen} drawerPosition="bottom">
        <ResponsiveDialogContent dir="rtl" className="text-right sm:max-w-md">
          <ResponsiveDialogHeader className="text-right">
            <ResponsiveDialogTitle className="text-right">
              افزودن تراکنش جدید
            </ResponsiveDialogTitle>
            <ResponsiveDialogDescription className="sr-only">
              شارژ کیف پول یا استرداد وجه برای {client.fullName}
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>

          <form onSubmit={handleCreateSubmit}>
            <ResponsiveDialogPanel className="no-scrollbar max-h-[70vh] overflow-y-auto px-1">
              <FieldGroup>
                <div className="grid grid-cols-2 gap-2 rounded-xl bg-muted p-1">
                  <button
                    type="button"
                    onClick={() => setTxType("DEPOSIT")}
                    className={`rounded-lg py-2 text-xs font-bold transition-colors ${
                      txType === "DEPOSIT"
                        ? "bg-emerald-600 text-white shadow-xs"
                        : "text-muted-foreground"
                    }`}
                  >
                    شارژ کیف پول ↓
                  </button>
                  <button
                    type="button"
                    onClick={() => setTxType("REFUND")}
                    className={`rounded-lg py-2 text-xs font-bold transition-colors ${
                      txType === "REFUND"
                        ? "bg-rose-600 text-white shadow-xs"
                        : "text-muted-foreground"
                    }`}
                  >
                    استرداد از کیف پول ↑
                  </button>
                </div>

                <Field>
                  <FieldLabel>مبلغ (تومان) *</FieldLabel>
                  <PriceInput
                    locale="fa-IR"
                    value={amount}
                    onValueChange={(v) => setAmount(v || 0)}
                  />
                </Field>

                <Field>
                  <FieldLabel>روش پرداخت</FieldLabel>
                  <Select
                    value={paymentMethod}
                    items={PAYMENT_METHODS}
                    onValueChange={(val) => setPaymentMethod(val || "POS")}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PAYMENT_METHODS.map((m) => (
                        <SelectItem key={m.value} value={m.value}>
                          {m.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>

                {paymentMethod === "POS" && (
                  <Field>
                    <FieldLabel>دستگاه کارت‌خوان</FieldLabel>
                    <Select
                      value={terminalId}
                      items={[
                        { value: "NONE", label: "انتخاب کنید" },
                        ...terminals,
                      ]}
                      onValueChange={(val) => setTerminalId(val || "NONE")}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="NONE">انتخاب کنید</SelectItem>
                        {terminals.map((t) => (
                          <SelectItem key={t.value} value={t.value}>
                            {t.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                )}

                <Field>
                  <FieldLabel>توضیحات *</FieldLabel>
                  <Textarea
                    required
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="توضیحات تراکنش..."
                  />
                </Field>
              </FieldGroup>
            </ResponsiveDialogPanel>

            <ResponsiveDialogFooter>
              <ResponsiveDialogDesktopOnly>
                <Button
                  type="button"
                  variant="outline"
                  disabled={isPending}
                  onClick={() => setIsAddOpen(false)}
                >
                  انصراف
                </Button>
              </ResponsiveDialogDesktopOnly>
              <Button type="submit" disabled={isPending}>
                {isPending ? "در حال ثبت..." : "ثبت تراکنش"}
              </Button>
            </ResponsiveDialogFooter>
          </form>
        </ResponsiveDialogContent>
      </ResponsiveDialog>

      {/* مودال ویرایش تراکنش */}
      <ResponsiveDialog
        open={Boolean(editingTx)}
        onOpenChange={(open) => {
          if (!open) {
            setEditingTx(null);
            setEditNeedsConfirm(false);
          }
        }}
        drawerPosition="bottom"
      >
        <ResponsiveDialogContent dir="rtl" className="text-right sm:max-w-md">
          <ResponsiveDialogHeader className="text-right">
            <ResponsiveDialogTitle className="text-right">
              ویرایش تراکنش کیف پول
            </ResponsiveDialogTitle>
            <ResponsiveDialogDescription className="sr-only">
              ویرایش مبلغ و توضیحات تراکنش کیف پول
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>

          <ResponsiveDialogPanel className="no-scrollbar max-h-[70vh] overflow-y-auto px-1">
            <FieldGroup>
              {editingTx && isLinkedToInvoiceOrCashback(editingTx) && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-600 dark:text-red-400"
                >
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                  <div className="space-y-1">
                    <div className="font-bold">
                      هشدار: این تراکنش متصل به فاکتور یا کش‌بک است!
                    </div>
                    <div>
                      با ویرایش این مبلغ، علاوه بر موجودی کیف پول، مقادیر فاکتور
                      مرتبط
                      {editingTx.invoiceNumber
                        ? ` (فاکتور #${editingTx.invoiceNumber})`
                        : ""}{" "}
                      نیز به‌صورت خودکار اصلاح خواهد شد.
                    </div>
                  </div>
                </div>
              )}

              <Field>
                <FieldLabel>مبلغ (تومان) *</FieldLabel>
                <PriceInput
                  locale="fa-IR"
                  value={editAmount}
                  onValueChange={(v) => setEditAmount(v || 0)}
                />
              </Field>

              <Field>
                <FieldLabel>توضیحات</FieldLabel>
                <Textarea
                  rows={3}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                />
              </Field>
            </FieldGroup>
          </ResponsiveDialogPanel>

          <ResponsiveDialogFooter>
            <ResponsiveDialogDesktopOnly>
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={() => {
                  setEditingTx(null);
                  setEditNeedsConfirm(false);
                }}
              >
                انصراف
              </Button>
            </ResponsiveDialogDesktopOnly>
            {editNeedsConfirm ? (
              <Button
                type="button"
                variant="destructive"
                disabled={isPending}
                onClick={() => handleUpdateSubmit(true)}
              >
                {isPending ? "در حال اصلاح..." : "تایید قطعی و اصلاح فاکتور"}
              </Button>
            ) : (
              <Button
                type="button"
                disabled={isPending}
                onClick={() => handleUpdateSubmit(false)}
              >
                {isPending ? "در حال ذخیره..." : "ذخیره تغییرات"}
              </Button>
            )}
          </ResponsiveDialogFooter>
        </ResponsiveDialogContent>
      </ResponsiveDialog>

      {/* مودال تایید حذف تراکنش */}
      <ResponsiveDialog
        open={Boolean(deletingTx)}
        onOpenChange={(open) => {
          if (!open) setDeletingTx(null);
        }}
        drawerPosition="bottom"
      >
        <ResponsiveDialogContent dir="rtl" className="text-right sm:max-w-md">
          <ResponsiveDialogHeader className="text-right">
            <ResponsiveDialogTitle className="text-right">
              حذف تراکنش کیف پول
            </ResponsiveDialogTitle>
            <ResponsiveDialogDescription className="sr-only">
              تایید حذف تراکنش و اصلاح موجودی کیف پول
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>

          <ResponsiveDialogPanel className="no-scrollbar max-h-[70vh] overflow-y-auto px-1">
            {deletingTx && (
              <div className="space-y-3 text-sm">
                <p>
                  آیا از حذف تراکنش به مبلغ{" "}
                  <strong>{deletingTx.amount.toLocaleString("fa-IR")} تومان</strong>{" "}
                  مطمئن هستید؟
                </p>

                {isLinkedToInvoiceOrCashback(deletingTx) && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-600 dark:text-red-400"
                  >
                    <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                    <div className="space-y-1">
                      <div className="font-bold">
                        خطا و هشدار قطعی: این تراکنش از طریق فاکتور یا کش‌بک ایجاد شده است!
                      </div>
                      <div>
                        در صورت تایید حذف، موجودی کیف پول برگشت داده می‌شود و فاکتور
                        مرتبط
                        {deletingTx.invoiceNumber
                          ? ` (فاکتور #${deletingTx.invoiceNumber})`
                          : ""}{" "}
                        به‌صورت خودکار اصلاح خواهد شد.
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </ResponsiveDialogPanel>

          <ResponsiveDialogFooter>
            <ResponsiveDialogDesktopOnly>
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={() => setDeletingTx(null)}
              >
                انصراف
              </Button>
            </ResponsiveDialogDesktopOnly>
            <Button
              type="button"
              variant="destructive"
              disabled={isPending}
              onClick={handleDeleteConfirm}
            >
              {isPending
                ? "در حال حذف..."
                : deletingTx && isLinkedToInvoiceOrCashback(deletingTx)
                  ? "تایید قطعی حذف و اصلاح فاکتور"
                  : "حذف تراکنش"}
            </Button>
          </ResponsiveDialogFooter>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </div>
  );
}
