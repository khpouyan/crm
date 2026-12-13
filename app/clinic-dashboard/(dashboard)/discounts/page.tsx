import { redirect } from "next/navigation"

import { prisma } from "@/lib/core/prisma"
import { getCurrentClinicContext } from "@/lib/auth/session"
import { hasPermission } from "@/lib/permissions"
import { DiscountsClient } from "@/components/clinic-dashboard/discounts/discounts-client"

export default async function DiscountsPage() {
  const ctx = await getCurrentClinicContext()
  if (!ctx) {
    redirect("/clinic-dashboard/login")
  }

  if (!ctx.clinicUser.isOwner && !hasPermission(ctx.clinicUser, "other.discounts")) {
    redirect("/clinic-dashboard")
  }

  const [clinic, discountCodes, cashbackRules, services, clients, staffs] =
    await Promise.all([
      prisma.clinic.findUnique({
        where: { id: ctx.clinicId },
        select: { fileCompletenessConfig: true },
      }),
      prisma.discountCode.findMany({
        where: { clinicId: ctx.clinicId },
        include: {
          services: { select: { id: true, title: true } },
          subServices: { select: { id: true, title: true, serviceId: true } },
          clients: { select: { id: true, fullName: true, fileNumber: true } },
          staffs: {
            select: {
              id: true,
              jobTitle: true,
              user: { select: { fullName: true } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.cashbackRule.findMany({
        where: { clinicId: ctx.clinicId },
        include: {
          services: { select: { id: true, title: true } },
          subServices: { select: { id: true, title: true, serviceId: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.service.findMany({
        where: { clinicId: ctx.clinicId },
        select: {
          id: true,
          title: true,
          subServices: {
            select: { id: true, title: true, price: true },
            orderBy: { title: "asc" },
          },
        },
        orderBy: { title: "asc" },
      }),
      prisma.client.findMany({
        where: { clinicId: ctx.clinicId },
        select: {
          id: true,
          fullName: true,
          fileNumber: true,
          user: { select: { phone: true } },
        },
        orderBy: [{ fileNumber: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }],
        take: 500,
      }),
      prisma.clinicUser.findMany({
        where: { clinicId: ctx.clinicId, deletedAt: null, isActive: true },
        select: {
          id: true,
          jobTitle: true,
          user: { select: { fullName: true } },
        },
        orderBy: { createdAt: "asc" },
      }),
    ])

  const configObj =
    clinic?.fileCompletenessConfig &&
    typeof clinic.fileCompletenessConfig === "object" &&
    !Array.isArray(clinic.fileCompletenessConfig)
      ? (clinic.fileCompletenessConfig as Record<string, unknown>)
      : {}
  const discountSettings =
    configObj.discountSettings && typeof configObj.discountSettings === "object"
      ? (configObj.discountSettings as { allowCombineWithCashback?: boolean })
      : {}

  return (
    <DiscountsClient
      initialAllowCombine={Boolean(discountSettings.allowCombineWithCashback)}
      discountCodes={discountCodes.map((d) => ({
        id: d.id,
        code: d.code,
        title: d.title,
        description: d.description ?? "",
        type: d.type,
        value: d.value,
        minDiscountAmount: d.minDiscountAmount,
        maxDiscountAmount: d.maxDiscountAmount,
        validFrom: d.validFrom.toISOString(),
        validTo: d.validTo.toISOString(),
        serviceDateFrom: d.serviceDateFrom?.toISOString() ?? null,
        serviceDateTo: d.serviceDateTo?.toISOString() ?? null,
        minInvoiceAmount: d.minInvoiceAmount,
        maxUsageCount: d.maxUsageCount,
        maxUsagePerClient: d.maxUsagePerClient,
        usedCount: d.usedCount,
        minServicePrice: d.minServicePrice,
        maxServicePrice: d.maxServicePrice,
        minServiceCount: d.minServiceCount,
        maxServiceCount: d.maxServiceCount,
        allowWithCashback: d.allowWithCashback,
        sendSmsOnCreate: d.sendSmsOnCreate,
        isActive: d.isActive,
        serviceIds: d.services.map((s) => s.id),
        subServiceIds: d.subServices.map((s) => s.id),
        clientIds: d.clients.map((c) => c.id),
        staffIds: d.staffs.map((s) => s.id),
        serviceTitles: d.services.map((s) => s.title),
        subServiceTitles: d.subServices.map((s) => s.title),
        clientCount: d.clients.length,
        staffCount: d.staffs.length,
      }))}
      cashbackRules={cashbackRules.map((c) => ({
        id: c.id,
        title: c.title,
        description: c.description ?? "",
        type: c.type,
        value: c.value,
        maxCashbackAmount: c.maxCashbackAmount,
        validFrom: c.validFrom.toISOString(),
        validTo: c.validTo.toISOString(),
        allowWithDiscountCode: c.allowWithDiscountCode,
        isActive: c.isActive,
        serviceIds: c.services.map((s) => s.id),
        subServiceIds: c.subServices.map((s) => s.id),
        serviceTitles: c.services.map((s) => s.title),
        subServiceTitles: c.subServices.map((s) => s.title),
      }))}
      services={services}
      clients={clients.map((c) => ({
        id: c.id,
        label: `${c.fullName || "بدون نام"}${c.fileNumber ? ` (پرونده ${c.fileNumber})` : ""}`,
      }))}
      staffs={staffs.map((s) => ({
        id: s.id,
        label: `${s.user.fullName || "پرسنل"} — ${s.jobTitle}`,
      }))}
    />
  )
}
