// app/clinic-dashboard/(dashboard)/clients/[id]/wallet/page.tsx
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClinicContext } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions";
import { ClientWalletClient } from "@/components/clinic-dashboard/clients/client-wallet-client";

export const metadata = {
  title: "کیف پول مراجع | پنل کلینیک",
};

export default async function ClientWalletPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await getCurrentClinicContext();
  if (!ctx) redirect("/clinic-dashboard/login");

  if (!hasPermission(ctx.clinicUser, "patients.view")) {
    redirect("/clinic-dashboard");
  }

  const { id } = await params;

  const [client, transactions, terminals] = await Promise.all([
    prisma.client.findFirst({
      where: { id, clinicId: ctx.clinicId },
      include: { user: { select: { fullName: true } } },
    }),
    prisma.walletTransaction.findMany({
      where: { clientId: id },
      include: {
        invoice: { select: { invoiceNumber: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.paymentTerminal.findMany({
      where: { clinicId: ctx.clinicId },
      include: { bankAccount: { select: { bankName: true } } },
    }),
  ]);

  if (!client) notFound();

  const totalDeposits = transactions
    .filter((t) => t.type === "DEPOSIT" || t.type === "CASHBACK" || t.type === "CREDIT")
    .reduce((sum, t) => sum + t.amount, 0);

  const totalOutflows = transactions
    .filter(
      (t) =>
        t.type === "WITHDRAW" ||
        t.type === "REFUND" ||
        t.type === "DEBIT" ||
        t.type === "CASHBACK_REVERSAL"
    )
    .reduce((sum, t) => sum + t.amount, 0);

  return (
    <ClientWalletClient
      client={{
        id: client.id,
        fullName: client.fullName || client.user.fullName || "مراجعه‌کننده",
        walletBalance: client.walletBalance,
      }}
      stats={{
        totalDeposits,
        totalOutflows,
        count: transactions.length,
      }}
      transactions={transactions.map((t) => ({
        id: t.id,
        type: t.type,
        source: t.source,
        amount: t.amount,
        paymentMethod: t.paymentMethod,
        terminalId: t.terminalId,
        invoiceId: t.invoiceId,
        invoiceNumber: t.invoice?.invoiceNumber ?? null,
        description: t.description,
        createdAt: t.createdAt.toISOString(),
      }))}
      terminals={terminals.map((t) => ({
        value: t.id,
        label: `${t.name} (${t.bankAccount.bankName})`,
      }))}
      canManageFinance={hasPermission(ctx.clinicUser, "finance.accounting")}
    />
  );
}
