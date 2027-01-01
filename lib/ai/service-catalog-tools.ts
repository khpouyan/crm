// lib/ai/service-catalog-tools.ts
import { prisma } from "@/lib/core/prisma";
import { hasPermission, buildServiceScopeFilter } from "@/lib/permissions";
import { findBestMatches, normalizePersianText } from "@/lib/ai/fuzzy-match";
import type {
  ClinicToolContext,
  ToolExecutionResult,
} from "@/lib/ai/clinic-tools";

export type ServiceCatalogDraftMode =
  | "CREATE_SERVICE"
  | "UPDATE_SERVICE"
  | "UPSERT_SUBSERVICES";

export interface DraftCatalogConsumable {
  uid: string;
  clinicProductId: string;
  productName: string;
  unit: string;
  quantity: number;
}

export interface DraftCatalogSubService {
  uid: string;
  id?: string; // در حالت ویرایش زیرسرویس موجود
  title: string;
  price: number;
  overrideTiming: boolean;
  durationMinutes?: number;
  attributes: { key: string; value: string }[];
  defaultProducts: DraftCatalogConsumable[];
}

export interface DraftServiceCatalogPayload {
  mode: ServiceCatalogDraftMode;
  serviceId?: string;
  serviceTitle: string;
  updateParentService: boolean;
  taxEnabled: boolean;
  durationMinutes: number;
  prepBeforeMinutes: number;
  restAfterMinutes: number;
  requiresPrivacy: boolean;
  assignedStaffIds: string[];
  assignedStaffNames: string[];
  defaultProducts: DraftCatalogConsumable[];
  subServices: DraftCatalogSubService[];
  warnings?: string[];
}

function roundQty(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function normalizeTitleKey(input: string): string {
  return normalizePersianText(input)
    .replace(/[آأإ]/g, "ا")
    .replace(/\s+/g, "");
}

function parseAttributesJson(raw: unknown): { key: string; value: string }[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (item): item is { key?: unknown; value?: unknown } =>
        typeof item === "object" && item !== null
    )
    .map((item) => ({
      key: String(item.key ?? "").trim(),
      value: String(item.value ?? "").trim(),
    }))
    .filter((item) => item.key !== "" && item.value !== "");
}

function clampMinutes(raw: unknown, fallback: number, min = 0, max = 480): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(num)));
}

export async function executeListClinicServices(
  args: Record<string, unknown>,
  ctx: ClinicToolContext
): Promise<ToolExecutionResult> {
  const canView =
    ctx.clinicUser.isOwner ||
    hasPermission(ctx.clinicUser, "services.view") ||
    hasPermission(ctx.clinicUser, "services.create") ||
    hasPermission(ctx.clinicUser, "services.edit");

  if (!canView) {
    return {
      data: { error: "شما مجوز مشاهده لیست خدمات کلینیک را ندارید." },
    };
  }

  const query = args.query ? String(args.query).trim() : "";
  const scopeFilter = buildServiceScopeFilter(ctx.clinicUser);

  const services = await prisma.service.findMany({
    where: {
      clinicId: ctx.clinicId,
      ...scopeFilter,
    },
    select: {
      id: true,
      title: true,
      taxEnabled: true,
      durationMinutes: true,
      requiresPrivacy: true,
      defaultServiceProducts: {
        select: {
          quantity: true,
          clinicProduct: { select: { name: true, unit: true } },
        },
      },
      subServices: {
        select: {
          id: true,
          title: true,
          price: true,
          durationMinutes: true,
          defaultProducts: {
            select: {
              quantity: true,
              clinicProduct: { select: { name: true, unit: true } },
            },
          },
        },
        orderBy: { title: "asc" },
      },
    },
    orderBy: { title: "asc" },
  });

  const filtered = query
    ? findBestMatches(
        query,
        services,
        (s) => `${s.title} ${s.subServices.map((ss) => ss.title).join(" ")}`,
        0.45,
        10
      ).map((m) => m.item)
    : services.slice(0, 20);

  return {
    data: {
      totalServicesCount: services.length,
      matchedCount: filtered.length,
      services: filtered.map((s) => ({
        title: s.title,
        durationMinutes: s.durationMinutes,
        taxEnabled: s.taxEnabled,
        requiresPrivacy: s.requiresPrivacy,
        defaultConsumables: s.defaultServiceProducts.map(
          (dp) => `${dp.clinicProduct.name} (${roundQty(dp.quantity)} ${dp.clinicProduct.unit})`
        ),
        subServices: s.subServices.map((ss) => ({
          title: ss.title,
          priceToman: ss.price,
          ...(ss.durationMinutes ? { durationMinutes: ss.durationMinutes } : {}),
          ...(ss.defaultProducts.length > 0
            ? {
                defaultConsumables: ss.defaultProducts.map(
                  (dp) =>
                    `${dp.clinicProduct.name} (${roundQty(dp.quantity)} ${dp.clinicProduct.unit})`
                ),
              }
            : {}),
        })),
      })),
    },
  };
}

export async function executePrepareUpsertServiceCatalog(
  args: Record<string, unknown>,
  ctx: ClinicToolContext
): Promise<ToolExecutionResult> {
  type RawConsumableArg = {
    productQuery?: string;
    quantity?: number;
  };
  type RawSubServiceArg = {
    existingSubServiceQuery?: string;
    title?: string;
    price?: number;
    durationMinutes?: number;
    defaultConsumables?: RawConsumableArg[];
  };

  const rawMode = String(args.mode || "CREATE_SERVICE").toUpperCase();
  const requestedMode: ServiceCatalogDraftMode =
    rawMode === "UPDATE_SERVICE" || rawMode === "UPSERT_SUBSERVICES"
      ? rawMode
      : "CREATE_SERVICE";

  const requiredPerm =
    requestedMode === "UPDATE_SERVICE" ? "services.edit" : "services.create";
  if (!hasPermission(ctx.clinicUser, requiredPerm)) {
    return {
      data: {
        error:
          requiredPerm === "services.edit"
            ? "شما مجوز ویرایش خدمات مطب (services.edit) را ندارید."
            : "شما مجوز تعریف خدمات و زیرسرویس جدید (services.create) را ندارید.",
      },
    };
  }

  const rawTitle = String(args.title || "").trim();
  const rawExistingQuery = String(args.existingServiceQuery || "").trim();
  const rawSubServices: RawSubServiceArg[] = Array.isArray(args.subServices)
    ? (args.subServices as RawSubServiceArg[])
    : [];
  const rawParentConsumables: RawConsumableArg[] = Array.isArray(
    args.defaultConsumables
  )
    ? (args.defaultConsumables as RawConsumableArg[])
    : [];
  const rawStaffQueries: string[] = Array.isArray(args.assignedStaffQueries)
    ? args.assignedStaffQueries.map((x) => String(x || "").trim()).filter(Boolean)
    : [];

  if (!rawTitle && !rawExistingQuery) {
    return {
      data: { error: "عنوان خدمت اصلی برای تعریف یا ویرایش الزامی است." },
    };
  }

  const scopeFilter = buildServiceScopeFilter(ctx.clinicUser);

  const [existingServices, clinicProducts, clinicStaff] = await Promise.all([
    prisma.service.findMany({
      where: { clinicId: ctx.clinicId, ...scopeFilter },
      select: {
        id: true,
        title: true,
        taxEnabled: true,
        durationMinutes: true,
        prepBeforeMinutes: true,
        restAfterMinutes: true,
        requiresPrivacy: true,
        assignedStaff: {
          select: { id: true, user: { select: { fullName: true } } },
        },
        defaultServiceProducts: {
          select: {
            clinicProductId: true,
            quantity: true,
            clinicProduct: { select: { id: true, name: true, unit: true } },
          },
        },
        subServices: {
          select: {
            id: true,
            title: true,
            price: true,
            durationMinutes: true,
            attributes: true,
            defaultProducts: {
              select: {
                clinicProductId: true,
                quantity: true,
                clinicProduct: { select: { id: true, name: true, unit: true } },
              },
            },
          },
        },
      },
    }),
    rawParentConsumables.length > 0 ||
    rawSubServices.some((s) => (s.defaultConsumables?.length ?? 0) > 0)
      ? prisma.clinicProduct.findMany({
          where: { clinicId: ctx.clinicId },
          select: { id: true, name: true, code: true, unit: true },
        })
      : Promise.resolve([]),
    rawStaffQueries.length > 0
      ? prisma.clinicUser.findMany({
          where: {
            clinicId: ctx.clinicId,
            isActive: true,
            deletedAt: null,
          },
          select: {
            id: true,
            jobTitle: true,
            user: { select: { fullName: true } },
          },
        })
      : Promise.resolve([]),
  ]);

  const warnings: string[] = [];

  const resolveConsumableList = (
    rawList: RawConsumableArg[]
  ): DraftCatalogConsumable[] => {
    const merged = new Map<string, DraftCatalogConsumable>();
    for (const item of rawList) {
      const pq = String(item.productQuery || "").trim();
      if (!pq) continue;
      const match = findBestMatches(
        pq,
        clinicProducts,
        (p) => `${p.name} ${p.code || ""}`,
        0.48,
        1
      )[0]?.item;
      if (!match) {
        warnings.push(
          `کالای «${pq}» در انبار کلینیک یافت نشد و به لیست مصرفی پیش‌فرض اضافه نشد.`
        );
        continue;
      }
      const qtyNum = Number(item.quantity);
      const qty = Number.isFinite(qtyNum) && qtyNum > 0 ? roundQty(qtyNum) : 1;
      const prev = merged.get(match.id);
      if (prev) {
        prev.quantity = roundQty(prev.quantity + qty);
      } else {
        merged.set(match.id, {
          uid: crypto.randomUUID(),
          clinicProductId: match.id,
          productName: match.name,
          unit: match.unit,
          quantity: qty,
        });
      }
    }
    return Array.from(merged.values());
  };

  let matchedService: (typeof existingServices)[number] | undefined;
  let effectiveMode: ServiceCatalogDraftMode = requestedMode;

  if (requestedMode === "UPDATE_SERVICE" || requestedMode === "UPSERT_SUBSERVICES") {
    const lookup = rawExistingQuery || rawTitle;
    matchedService = findBestMatches(
      lookup,
      existingServices,
      (s) => s.title,
      0.52,
      1
    )[0]?.item;

    if (!matchedService) {
      if (requestedMode === "UPSERT_SUBSERVICES" && rawTitle) {
        // اگر سرویس اصلی هنوز وجود نداشت، می‌توان آن را همراه زیرسرویس‌ها ساخت
        effectiveMode = "CREATE_SERVICE";
      } else {
        return {
          data: {
            error: `خدمت اصلی نزدیک به «${lookup}» در کاتالوگ کلینیک یافت نشد.`,
          },
        };
      }
    }
  } else {
    // CREATE_SERVICE: بررسی تکراری بودن عنوان
    const key = normalizeTitleKey(rawTitle);
    const exactExisting = existingServices.find(
      (s) => normalizeTitleKey(s.title) === key
    );
    if (exactExisting) {
      if (rawSubServices.length > 0) {
        // هوشمندانه تبدیل به افزودن/ویرایش زیرسرویس روی همین خدمت موجود
        matchedService = exactExisting;
        effectiveMode = "UPSERT_SUBSERVICES";
      } else {
        return {
          data: {
            status: "ALREADY_EXISTS",
            existingService: {
              title: exactExisting.title,
              durationMinutes: exactExisting.durationMinutes,
              taxEnabled: exactExisting.taxEnabled,
              subServicesCount: exactExisting.subServices.length,
              subServices: exactExisting.subServices.map((ss) => ({
                title: ss.title,
                priceToman: ss.price,
              })),
            },
            instruction:
              "این خدمت قبلاً در کاتالوگ مطب تعریف شده است. از کاربر بپرسید آیا می‌خواهد زیرسرویس جدیدی به آن اضافه کند یا مشخصات آن را ویرایش کند.",
          },
        };
      }
    }
  }

  // در حالت ویرایش، دسترسی services.edit چک شود
  const isUpdatingExistingSub =
    Boolean(matchedService) &&
    rawSubServices.some((s) => Boolean(s.existingSubServiceQuery));
  if (
    (effectiveMode === "UPDATE_SERVICE" || isUpdatingExistingSub) &&
    !hasPermission(ctx.clinicUser, "services.edit")
  ) {
    return {
      data: { error: "شما مجوز ویرایش خدمات و زیرسرویس‌ها (services.edit) را ندارید." },
    };
  }

  // تعیین تنظیمات خدمت اصلی
  const updateParentService = effectiveMode !== "UPSERT_SUBSERVICES";
  const serviceTitle =
    effectiveMode === "UPDATE_SERVICE"
      ? rawTitle || matchedService!.title
      : matchedService
      ? matchedService.title
      : rawTitle;

  const taxEnabled =
    typeof args.taxEnabled === "boolean"
      ? args.taxEnabled
      : matchedService?.taxEnabled ?? false;

  const durationMinutes =
    args.durationMinutes !== undefined
      ? clampMinutes(args.durationMinutes, matchedService?.durationMinutes ?? 30, 5, 480)
      : matchedService?.durationMinutes ?? 30;

  const prepBeforeMinutes =
    args.prepBeforeMinutes !== undefined
      ? clampMinutes(args.prepBeforeMinutes, matchedService?.prepBeforeMinutes ?? 0, 0, 240)
      : matchedService?.prepBeforeMinutes ?? 0;

  const restAfterMinutes =
    args.restAfterMinutes !== undefined
      ? clampMinutes(args.restAfterMinutes, matchedService?.restAfterMinutes ?? 0, 0, 180)
      : matchedService?.restAfterMinutes ?? 0;

  const requiresPrivacy =
    typeof args.requiresPrivacy === "boolean"
      ? args.requiresPrivacy
      : matchedService?.requiresPrivacy ?? false;

  // پرسنل منتسب به خدمت
  let assignedStaffIds: string[] =
    matchedService?.assignedStaff.map((st) => st.id) ?? [];
  let assignedStaffNames: string[] =
    matchedService?.assignedStaff.map((st) => st.user.fullName || "پرسنل") ?? [];

  if (rawStaffQueries.length > 0 && clinicStaff.length > 0) {
    const idSet = new Set<string>(
      effectiveMode === "UPDATE_SERVICE" ? assignedStaffIds : []
    );
    const nameMap = new Map<string, string>(
      assignedStaffIds.map((id, i) => [id, assignedStaffNames[i] || "پرسنل"])
    );
    for (const sq of rawStaffQueries) {
      const m = findBestMatches(
        sq,
        clinicStaff,
        (st) => `${st.user.fullName || ""} ${st.jobTitle || ""}`,
        0.52,
        1
      )[0]?.item;
      if (m) {
        idSet.add(m.id);
        nameMap.set(m.id, m.user.fullName || m.jobTitle || "پرسنل");
      } else {
        warnings.push(`پرسنلی نزدیک به «${sq}» یافت نشد.`);
      }
    }
    assignedStaffIds = Array.from(idSet);
    assignedStaffNames = assignedStaffIds.map((id) => nameMap.get(id) || "پرسنل");
  }

  // مصرفی‌های پیش‌فرض خدمت اصلی (در حالت ویرایش، قبلی‌ها حفظ و جدیدها ادغام می‌شوند)
  const existingParentDefaults: DraftCatalogConsumable[] =
    matchedService?.defaultServiceProducts.map((dp) => ({
      uid: crypto.randomUUID(),
      clinicProductId: dp.clinicProductId,
      productName: dp.clinicProduct.name,
      unit: dp.clinicProduct.unit,
      quantity: roundQty(dp.quantity),
    })) ?? [];

  const newlyResolvedParentDefaults = resolveConsumableList(rawParentConsumables);
  const parentConsumablesMap = new Map<string, DraftCatalogConsumable>();
  for (const item of existingParentDefaults) {
    parentConsumablesMap.set(item.clinicProductId, item);
  }
  for (const item of newlyResolvedParentDefaults) {
    parentConsumablesMap.set(item.clinicProductId, item);
  }
  const defaultProducts = Array.from(parentConsumablesMap.values());

  // آماده‌سازی زیرسرویس‌ها
  const resolvedSubServices: DraftCatalogSubService[] = [];
  for (const rawSub of rawSubServices) {
    const subTitleInput = String(rawSub.title || "").trim();
    const existingSubLookup = String(
      rawSub.existingSubServiceQuery || subTitleInput
    ).trim();

    let matchedSub:
      | NonNullable<typeof matchedService>["subServices"][number]
      | undefined;

    if (matchedService && existingSubLookup) {
      const exactKey = normalizeTitleKey(existingSubLookup);
      matchedSub =
        matchedService.subServices.find(
          (ss) => normalizeTitleKey(ss.title) === exactKey
        ) ||
        (rawSub.existingSubServiceQuery
          ? findBestMatches(
              rawSub.existingSubServiceQuery,
              matchedService.subServices,
              (ss) => ss.title,
              0.55,
              1
            )[0]?.item
          : undefined);
    }

    const finalSubTitle = subTitleInput || matchedSub?.title || "";
    if (!finalSubTitle) continue;

    const rawPrice = Number(rawSub.price);
    const finalPrice =
      Number.isFinite(rawPrice) && rawPrice > 0
        ? Math.round(rawPrice)
        : matchedSub?.price ?? 0;

    if (finalPrice <= 0) {
      warnings.push(
        `قیمت زیرسرویس «${finalSubTitle}» مشخص نشده؛ لطفاً در کارت تایید وارد کنید.`
      );
    }

    const hasCustomDuration =
      rawSub.durationMinutes !== undefined &&
      Number.isFinite(Number(rawSub.durationMinutes)) &&
      Number(rawSub.durationMinutes) > 0;
    const overrideTiming = hasCustomDuration || Boolean(matchedSub?.durationMinutes);
    const subDuration = hasCustomDuration
      ? clampMinutes(rawSub.durationMinutes, durationMinutes, 5, 480)
      : matchedSub?.durationMinutes ?? undefined;

    const existingSubDefaults: DraftCatalogConsumable[] =
      matchedSub?.defaultProducts.map((dp) => ({
        uid: crypto.randomUUID(),
        clinicProductId: dp.clinicProductId,
        productName: dp.clinicProduct.name,
        unit: dp.clinicProduct.unit,
        quantity: roundQty(dp.quantity),
      })) ?? [];

    const newSubDefaults = resolveConsumableList(rawSub.defaultConsumables ?? []);
    const subConsMap = new Map<string, DraftCatalogConsumable>();
    for (const item of existingSubDefaults) {
      subConsMap.set(item.clinicProductId, item);
    }
    for (const item of newSubDefaults) {
      subConsMap.set(item.clinicProductId, item);
    }

    resolvedSubServices.push({
      uid: crypto.randomUUID(),
      id: matchedSub?.id,
      title: finalSubTitle,
      price: finalPrice,
      overrideTiming,
      durationMinutes: subDuration,
      attributes: matchedSub ? parseAttributesJson(matchedSub.attributes) : [],
      defaultProducts: Array.from(subConsMap.values()),
    });
  }

  if (
    effectiveMode === "UPSERT_SUBSERVICES" &&
    resolvedSubServices.length === 0
  ) {
    return {
      data: {
        error:
          "لطفاً حداقل یک زیرسرویس (عنوان و قیمت) برای افزودن یا ویرایش مشخص کنید.",
      },
    };
  }

  const draftTitle =
    effectiveMode === "CREATE_SERVICE"
      ? "تایید تعریف خدمت جدید مطب"
      : effectiveMode === "UPDATE_SERVICE"
      ? `تایید ویرایش خدمت: ${matchedService!.title}`
      : `تایید افزودن / ویرایش زیرسرویس برای «${serviceTitle}»`;

  const draftSummary =
    effectiveMode === "UPSERT_SUBSERVICES"
      ? `${resolvedSubServices.length.toLocaleString("fa-IR")} زیرسرویس برای خدمت «${serviceTitle}» آماده ثبت است.`
      : `خدمت «${serviceTitle}»${
          resolvedSubServices.length > 0
            ? ` همراه با ${resolvedSubServices.length.toLocaleString("fa-IR")} زیرسرویس`
            : ""
        } (مدت: ${durationMinutes.toLocaleString("fa-IR")} دقیقه) آماده ذخیره است.`;

  const payload: DraftServiceCatalogPayload = {
    mode: effectiveMode,
    serviceId: matchedService?.id,
    serviceTitle,
    updateParentService,
    taxEnabled,
    durationMinutes,
    prepBeforeMinutes,
    restAfterMinutes,
    requiresPrivacy,
    assignedStaffIds,
    assignedStaffNames,
    defaultProducts,
    subServices: resolvedSubServices,
    warnings: warnings.length > 0 ? warnings : undefined,
  };

  return {
    data: {
      status: "DRAFT_READY",
      mode: effectiveMode,
      serviceTitle,
      durationMinutes,
      taxEnabled,
      defaultConsumablesCount: defaultProducts.length,
      subServicesCount: resolvedSubServices.length,
      subServices: resolvedSubServices.map((ss) => ({
        title: ss.title,
        priceToman: ss.price,
        isEdit: Boolean(ss.id),
      })),
      ...(warnings.length > 0 ? { warnings } : {}),
    },
    draftAction: {
      type: "UPSERT_SERVICE_CATALOG",
      title: draftTitle,
      summary: draftSummary,
      payload,
    },
  };
}
