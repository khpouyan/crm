// app/admin-dashboard/(dashboard)/ai-models/actions.ts
"use server";

import { revalidatePath } from "next/cache";
import {
  AiModelKind,
  AiPricingUnit,
  AiProviderAdapter,
  type Prisma,
} from "@prisma/client";
import { prisma } from "@/lib/core/prisma";
import { getCurrentSuperAdmin } from "@/lib/auth/admin-session";
import { normalizePersianDigits } from "@/lib/core/normalize-persian-digits";
import {
  getUsdToTomanRate,
  updateExchangeRateSettings,
} from "@/lib/integrations/exchange-rate";
import {
  findInvalidByteStringChar,
  testAiProviderConnection,
  type ProviderConnectionTestResult,
} from "@/lib/ai/providers";
async function requireSuperAdmin() {
  const admin = await getCurrentSuperAdmin();
  if (!admin) {
    throw new Error("دسترسی غیرمجاز: نشست مدیرکل معتبر نیست یا منقضی شده است.");
  }
  return admin;
}

function parseNonNegativeFloat(raw: unknown, fallback = 0): number {
  if (raw === null || raw === undefined || raw === "") return fallback;
  const cleaned = normalizePersianDigits(String(raw)).replace(/,/g, "").trim();
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num < 0) return fallback;
  return num;
}

function parseOptionalFloat(raw: unknown): number | null {
  if (raw === null || raw === undefined || String(raw).trim() === "") {
    return null;
  }
  const cleaned = normalizePersianDigits(String(raw)).replace(/,/g, "").trim();
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num < 0) return null;
  return num;
}

function sanitizeHeadersJson(raw?: string): Prisma.InputJsonValue {
  const text = (raw || "").trim();
  if (!text) return {};
  const parsed = JSON.parse(text) as unknown;
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("فرمت هدرهای سفارشی باید یک شیء JSON معتبر باشد.");
  }
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
    const key = k.trim();
    if (!key) continue;
    if (typeof v !== "string") {
      throw new Error(`مقدار هدر «${key}» باید رشته متنی باشد.`);
    }
    const badKey = findInvalidByteStringChar(key);
    if (badKey) {
      throw new Error(`نام هدر «${key}» دارای ${badKey.label} است.`);
    }
    const cleanVal = v.trim();
    const badVal = findInvalidByteStringChar(cleanVal);
    if (badVal) {
      throw new Error(`مقدار هدر «${key}» دارای ${badVal.label} است.`);
    }
    out[key] = cleanVal;
    out[key] = v.trim();
  }

  return out as unknown as Prisma.InputJsonValue;
}

export async function upsertAiProviderAction(input: {
  id?: string;
  key: string;
  title: string;
  adapterType: AiProviderAdapter;
  baseUrl?: string | null;
  apiKeyEnvName?: string | null;
  defaultHeadersJson?: string;
  commissionPercent: number | string;
  isActive: boolean;
  isDefault: boolean;
  sortOrder?: number | string;
  notes?: string | null;
}) {
  try {
    await requireSuperAdmin();

    const cleanTitle = input.title.trim();
    if (!cleanTitle) {
      return { success: false, error: "عنوان پروایدر الزامی است." };
    }

    const cleanKey = input.key
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_]/g, "_");
    if (!cleanKey) {
      return {
        success: false,
        error: "کلید انگلیسی پروایدر (مثل LIARA یا OPENAI) الزامی است.",
      };
    }

    const envName = input.apiKeyEnvName?.trim() || null;
    if (envName && !/^[A-Z0-9_]+$/.test(envName)) {
      return {
        success: false,
        error: "نام متغیر محیطی باید با حروف بزرگ انگلیسی، عدد و _ باشد (مثل OPENAI_API_KEY).",
      };
    }

    const headers = sanitizeHeadersJson(input.defaultHeadersJson);
    const commissionPercent = parseNonNegativeFloat(input.commissionPercent, 0);
    const sortOrder = Math.floor(parseNonNegativeFloat(input.sortOrder, 0));
    const baseUrl = input.baseUrl?.trim() || null;

    await prisma.$transaction(async (tx) => {
      let savedId = input.id;
      if (input.id) {
        const existing = await tx.platformAiProvider.findUnique({
          where: { id: input.id },
        });
        if (!existing) {
          throw new Error("پروایدر مورد نظر یافت نشد.");
        }

        const updated = await tx.platformAiProvider.update({
          where: { id: existing.id },
          data: {
            title: cleanTitle,
            adapterType: input.adapterType,
            baseUrl,
            apiKeyEnvName: envName,
            defaultHeaders: headers,
            commissionPercent,
            isActive: input.isActive,
            isDefault: input.isDefault,
            sortOrder,
            notes: input.notes?.trim() || null,
          },
        });
        savedId = updated.id;
      } else {
        const dup = await tx.platformAiProvider.findUnique({
          where: { key: cleanKey },
          select: { id: true },
        });
        if (dup) {
          throw new Error(`پروایدری با کلید «${cleanKey}» قبلاً ثبت شده است.`);
        }
        const created = await tx.platformAiProvider.create({
          data: {
            key: cleanKey,
            title: cleanTitle,
            adapterType: input.adapterType,
            baseUrl,
            apiKeyEnvName: envName,
            defaultHeaders: headers,
            commissionPercent,
            isActive: input.isActive,
            isDefault: input.isDefault,
            sortOrder,
            notes: input.notes?.trim() || null,
          },
        });
        savedId = created.id;
      }

      if (input.isDefault && savedId) {
        await tx.platformAiProvider.updateMany({
          where: { id: { not: savedId } },
          data: { isDefault: false },
        });
      }
    });

    revalidatePath("/admin-dashboard/ai-models");
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در ذخیره پروایدر.",
    };
  }
}

export async function deleteAiProviderAction(providerId: string) {
  try {
    await requireSuperAdmin();

    const provider = await prisma.platformAiProvider.findUnique({
      where: { id: providerId },
      include: { _count: { select: { models: true } } },
    });
    if (!provider) {
      return { success: false, error: "پروایدر یافت نشد." };
    }
    if (provider._count.models > 0) {
      return {
        success: false,
        error: `این پروایدر ${provider._count.models.toLocaleString("fa-IR")} مدل متصل دارد. ابتدا آن‌ها را حذف یا به پروایدر دیگری منتقل کنید.`,
      };
    }

    await prisma.platformAiProvider.delete({ where: { id: providerId } });
    revalidatePath("/admin-dashboard/ai-models");
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در حذف پروایدر.",
    };
  }
}

export async function upsertAiModelAction(input: {
  id?: string;
  providerId: string;
  modelKey: string;
  title: string;
  kind: AiModelKind;
  pricingUnit: AiPricingUnit;
  inputPriceUsd: number | string;
  cachedInputPriceUsd: number | string;
  outputPriceUsd: number | string;
  commissionOverridePercent?: number | string | null;
  markupPercent: number | string;
  isActive: boolean;
  isDefault: boolean;
  sortOrder?: number | string;
  description?: string | null;
}) {
  try {
    await requireSuperAdmin();

    const cleanModelKey = input.modelKey.trim();
    const cleanTitle = input.title.trim();
    if (!cleanModelKey || !cleanTitle) {
      return {
        success: false,
        error: "شناسه فنی مدل (Model Key) و نام نمایشی الزامی هستند.",
      };
    }

    const provider = await prisma.platformAiProvider.findUnique({
      where: { id: input.providerId },
    });
    if (!provider) {
      return { success: false, error: "پروایدر انتخاب‌شده معتبر نیست." };
    }

    const inputPriceUsd = parseNonNegativeFloat(input.inputPriceUsd, 0);
    const cachedInputPriceUsd = parseNonNegativeFloat(
      input.cachedInputPriceUsd,
      0
    );
    const outputPriceUsd = parseNonNegativeFloat(input.outputPriceUsd, 0);
    const commissionOverridePercent = parseOptionalFloat(
      input.commissionOverridePercent
    );
    const markupPercent = parseNonNegativeFloat(input.markupPercent, 0);
    const sortOrder = Math.floor(parseNonNegativeFloat(input.sortOrder, 0));

    await prisma.$transaction(async (tx) => {
      const duplicate = await tx.platformAiModel.findFirst({
        where: {
          provider: provider.key,
          modelKey: cleanModelKey,
          ...(input.id ? { id: { not: input.id } } : {}),
        },
        select: { id: true },
      });
      if (duplicate) {
        throw new Error(
          `مدل «${cleanModelKey}» قبلاً برای پروایدر «${provider.title}» ثبت شده است.`
        );
      }

      let savedId = input.id;
      if (input.id) {
        const updated = await tx.platformAiModel.update({
          where: { id: input.id },
          data: {
            providerId: provider.id,
            provider: provider.key,
            modelKey: cleanModelKey,
            title: cleanTitle,
            kind: input.kind,
            pricingUnit: input.pricingUnit,
            inputPriceUsd,
            cachedInputPriceUsd,
            outputPriceUsd,
            commissionOverridePercent,
            markupPercent,
            isActive: input.isActive,
            isDefault: input.isDefault,
            sortOrder,
            description: input.description?.trim() || null,
          },
        });
        savedId = updated.id;
      } else {
        const created = await tx.platformAiModel.create({
          data: {
            providerId: provider.id,
            provider: provider.key,
            modelKey: cleanModelKey,
            title: cleanTitle,
            kind: input.kind,
            pricingUnit: input.pricingUnit,
            inputPriceUsd,
            cachedInputPriceUsd,
            outputPriceUsd,
            commissionOverridePercent,
            markupPercent,
            isActive: input.isActive,
            isDefault: input.isDefault,
            sortOrder,
            description: input.description?.trim() || null,
          },
        });
        savedId = created.id;
      }

      if (input.isDefault && savedId) {
        await tx.platformAiModel.updateMany({
          where: { kind: input.kind, id: { not: savedId } },
          data: { isDefault: false },
        });
      }
    });

    revalidatePath("/admin-dashboard/ai-models");
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در ذخیره مدل.",
    };
  }
}

export async function toggleAiModelActiveAction(
  modelId: string,
  isActive: boolean
) {
  try {
    await requireSuperAdmin();
    await prisma.platformAiModel.update({
      where: { id: modelId },
      data: { isActive },
    });
    revalidatePath("/admin-dashboard/ai-models");
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در تغییر وضعیت مدل.",
    };
  }
}

export async function deleteAiModelAction(modelId: string) {
  try {
    await requireSuperAdmin();
    await prisma.platformAiModel.delete({ where: { id: modelId } });
    revalidatePath("/admin-dashboard/ai-models");
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در حذف مدل.",
    };
  }
}

export async function refreshExchangeRateByAdminAction() {
  try {
    await requireSuperAdmin();
    const snap = await getUsdToTomanRate({ forceRefresh: true });
    revalidatePath("/admin-dashboard/ai-models");
    return {
      success: true,
      snapshot: {
        ...snap,
        providerUpdatedAt: snap.providerUpdatedAt?.toISOString() ?? null,
        lastFetchedAt: snap.lastFetchedAt?.toISOString() ?? null,
      },
    };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در دریافت نرخ ارز.",
    };
  }
}

export async function updateExchangeRateSettingsByAdminAction(input: {
  useManualOverride: boolean;
  manualOverride?: number | string | null;
}) {
  try {
    await requireSuperAdmin();
    const parsed = parseOptionalFloat(input.manualOverride);
    const snap = await updateExchangeRateSettings({
      useManualOverride: input.useManualOverride,
      manualOverride: parsed ? Math.round(parsed) : null,
    });
    revalidatePath("/admin-dashboard/ai-models");
    return {
      success: true,
      snapshot: {
        ...snap,
        providerUpdatedAt: snap.providerUpdatedAt?.toISOString() ?? null,
        lastFetchedAt: snap.lastFetchedAt?.toISOString() ?? null,
      },
    };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در ذخیره نرخ ارز.",
    };
  }
}
export async function testAiProviderConnectionAction(
  providerId: string
): Promise<
  | { success: true; result: ProviderConnectionTestResult }
  | { success: false; error: string }
> {
  try {
    await requireSuperAdmin();

    const provider = await prisma.platformAiProvider.findUnique({
      where: { id: providerId },
      include: {
        models: {
          where: { isActive: true, kind: AiModelKind.LLM },
          orderBy: [{ isDefault: "desc" }, { sortOrder: "asc" }],
          take: 1,
          select: { modelKey: true },
        },
      },
    });

    if (!provider) {
      return { success: false, error: "پروایدر مورد نظر یافت نشد." };
    }

    const result = await testAiProviderConnection(provider, {
      testModelKey: provider.models[0]?.modelKey ?? null,
    });

    return { success: true, result };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "خطا در اجرای تست اتصال.",
    };
  }
}
