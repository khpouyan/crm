// lib/integrations/exchange-rate.ts
import { prisma } from "@/lib/core/prisma";

const EXCHANGE_RATE_ROW_ID = "USD_IRT";
const CACHE_TTL_MS = 60 * 60 * 1000; // ۱ ساعت
const DEFAULT_FALLBACK_USD_TOMAN =
  Number(process.env.DEFAULT_USD_TO_TOMAN) || 90000;
const ARZDIGITAL_PRICES_URL =
  "https://api.arzdigital.com/v1/prices?slugs=united-states-dollar";

export interface ExchangeRateSnapshot {
  usdToToman: number;
  effectiveRate: number;
  manualOverride: number | null;
  useManualOverride: boolean;
  source: string;
  providerUpdatedAt: Date | null;
  lastFetchedAt: Date | null;
  lastError: string | null;
  isStale: boolean;
}

let inflightFetch: Promise<ExchangeRateSnapshot> | null = null;

function toPositiveInt(raw: unknown): number | null {
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return null;
  return Math.round(num);
}

/**
 * استخراج هوشمند قیمت دلار به تومان (price_irt) از خروجی API ارزدیجیتال
 */
function parseArzDigitalUsdToman(payload: unknown): {
  priceToman: number | null;
  providerUpdatedAt: Date | null;
} {
  if (!payload || typeof payload !== "object") {
    return { priceToman: null, providerUpdatedAt: null };
  }

  const root = payload as Record<string, unknown>;
  const data = root.data;
  let candidate: Record<string, unknown> | null = null;

  if (Array.isArray(data) && data.length > 0) {
    const exact = data.find(
      (item) =>
        item &&
        typeof item === "object" &&
        (item as Record<string, unknown>).slug === "united-states-dollar"
    );
    candidate = (exact ?? data[0]) as Record<string, unknown>;
  } else if (data && typeof data === "object") {
    const obj = data as Record<string, unknown>;
    if (
      obj["united-states-dollar"] &&
      typeof obj["united-states-dollar"] === "object"
    ) {
      candidate = obj["united-states-dollar"] as Record<string, unknown>;
    } else {
      candidate = obj;
    }
  }

  if (!candidate) {
    return { priceToman: null, providerUpdatedAt: null };
  }

  let priceToman =
    toPositiveInt(candidate.price_irt) ??
    toPositiveInt(candidate.irt_price) ??
    toPositiveInt(candidate.priceIrt);

  if (!priceToman) {
    const rial =
      toPositiveInt(candidate.price_irr) ?? toPositiveInt(candidate.irr_price);
    if (rial) {
      priceToman = Math.round(rial / 10);
    }
  }

  if (!priceToman) {
    const generic = toPositiveInt(candidate.price);
    if (generic) {
      priceToman = generic > 500_000 ? Math.round(generic / 10) : generic;
    }
  }

  const rawUpdated =
    candidate.updated_at ?? candidate.last_updated ?? candidate.timestamp;
  let providerUpdatedAt: Date | null = null;
  if (typeof rawUpdated === "string" || typeof rawUpdated === "number") {
    const parsed = new Date(
      typeof rawUpdated === "number" && rawUpdated < 1e12
        ? rawUpdated * 1000
        : rawUpdated
    );
    if (!Number.isNaN(parsed.getTime())) {
      providerUpdatedAt = parsed;
    }
  }

  return { priceToman, providerUpdatedAt };
}

async function ensureExchangeRateRow() {
  return prisma.platformExchangeRate.upsert({
    where: { id: EXCHANGE_RATE_ROW_ID },
    update: {},
    create: {
      id: EXCHANGE_RATE_ROW_ID,
      usdToToman: DEFAULT_FALLBACK_USD_TOMAN,
      source: "ARZDIGITAL",
    },
  });
}

function toSnapshot(row: {
  usdToToman: number;
  manualOverride: number | null;
  useManualOverride: boolean;
  source: string;
  providerUpdatedAt: Date | null;
  lastFetchedAt: Date | null;
  lastError: string | null;
}): ExchangeRateSnapshot {
  const effectiveRate =
    row.useManualOverride && row.manualOverride && row.manualOverride > 0
      ? row.manualOverride
      : row.usdToToman > 0
      ? row.usdToToman
      : DEFAULT_FALLBACK_USD_TOMAN;

  const isStale =
    !row.lastFetchedAt ||
    Date.now() - row.lastFetchedAt.getTime() >= CACHE_TTL_MS;

  return {
    usdToToman: row.usdToToman,
    effectiveRate,
    manualOverride: row.manualOverride,
    useManualOverride: row.useManualOverride,
    source: row.source,
    providerUpdatedAt: row.providerUpdatedAt,
    lastFetchedAt: row.lastFetchedAt,
    lastError: row.lastError,
    isStale,
  };
}

async function fetchFromArzDigitalAndPersist(): Promise<ExchangeRateSnapshot> {
  const row = await ensureExchangeRateRow();
  const apiKey = process.env.ARZDIGITAL_API_KEY?.trim();

  if (!apiKey) {
    const updated = await prisma.platformExchangeRate.update({
      where: { id: EXCHANGE_RATE_ROW_ID },
      data: {
        lastError:
          "کلید محیطی ARZDIGITAL_API_KEY تنظیم نشده است؛ نرخ ذخیره‌شده فعلی استفاده می‌شود.",
      },
    });
    return toSnapshot(updated);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);

  try {
    const res = await fetch(ARZDIGITAL_PRICES_URL, {
      method: "GET",
      headers: {
        "X-API-Key": apiKey,
        Accept: "application/json",
      },
      cache: "no-store",
      signal: controller.signal,
    });

    const payload = (await res.json().catch(() => null)) as {
      status?: unknown;
      data?: unknown;
    } | null;

    if (!res.ok || payload?.status !== "success") {
      throw new Error(
        `پاسخ ناموفق از API ارزدیجیتال (HTTP ${res.status})`
      );
    }

    const { priceToman, providerUpdatedAt } = parseArzDigitalUsdToman(payload);
    if (!priceToman || priceToman < 10_000) {
      throw new Error("مقدار معتبر قیمت دلار به تومان در پاسخ API یافت نشد.");
    }

    const updated = await prisma.platformExchangeRate.update({
      where: { id: EXCHANGE_RATE_ROW_ID },
      data: {
        usdToToman: priceToman,
        source: "ARZDIGITAL",
        providerUpdatedAt: providerUpdatedAt ?? new Date(),
        lastFetchedAt: new Date(),
        lastError: null,
      },
    });

    return toSnapshot(updated);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "خطای نامشخص در ارتباط با ارزدیجیتال";
    const updated = await prisma.platformExchangeRate.update({
      where: { id: EXCHANGE_RATE_ROW_ID },
      data: {
        lastError: message,
      },
    });
    return toSnapshot(updated);
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * دریافت نرخ موثر دلار به تومان (با کش خودکار ۱ ساعته در دیتابیس)
 */
export async function getUsdToTomanRate(options?: {
  forceRefresh?: boolean;
}): Promise<ExchangeRateSnapshot> {
  const row = await ensureExchangeRateRow();
  const snap = toSnapshot(row);

  if (
    !options?.forceRefresh &&
    ((snap.useManualOverride && snap.manualOverride) || !snap.isStale)
  ) {
    return snap;
  }

  if (!inflightFetch) {
    inflightFetch = fetchFromArzDigitalAndPersist().finally(() => {
      inflightFetch = null;
    });
  }

  return inflightFetch;
}

/**
 * تنظیم نرخ دستی پشتیبان توسط سوپرادمین
 */
export async function updateExchangeRateSettings(input: {
  useManualOverride: boolean;
  manualOverride?: number | null;
}): Promise<ExchangeRateSnapshot> {
  await ensureExchangeRateRow();
  const manualVal =
    input.manualOverride && input.manualOverride > 0
      ? Math.round(input.manualOverride)
      : null;

  const updated = await prisma.platformExchangeRate.update({
    where: { id: EXCHANGE_RATE_ROW_ID },
    data: {
      useManualOverride: input.useManualOverride && Boolean(manualVal),
      manualOverride: manualVal,
    },
  });

  return toSnapshot(updated);
}
