// lib/ai/stt-hints-cache.ts
import { AiPricingUnit } from "@prisma/client";
import { prisma } from "@/lib/core/prisma";
import type { AiDomainKey } from "@/lib/ai/domain-packs";

interface StaticHintsBucket {
  fetchedAt: number;
  services: string[];
  products: string[];
  staff: string[];
  terminals: string[];
  creditProviders: string[];
}

interface TodayClientsBucket {
  fetchedAt: number;
  clients: string[];
}

interface ClinicHintsCacheEntry {
  staticBucket?: StaticHintsBucket;
  todayBucket?: TodayClientsBucket;
}

const STATIC_TTL_MS = 10 * 60 * 1000;
const TODAY_CLIENTS_TTL_MS = 2 * 60 * 1000;
const MAX_CACHED_CLINICS = 200;

const clinicHintsCache = new Map<string, ClinicHintsCacheEntry>();

function getTehranTodayRange(): { gte: Date; lte: Date } {
  const tehranOffsetMs = 3.5 * 60 * 60 * 1000;
  const tehranNow = new Date(Date.now() + tehranOffsetMs);
  const startMs = Date.UTC(
    tehranNow.getUTCFullYear(),
    tehranNow.getUTCMonth(),
    tehranNow.getUTCDate(),
    0,
    0,
    0,
    0
  );
  const endMs = Date.UTC(
    tehranNow.getUTCFullYear(),
    tehranNow.getUTCMonth(),
    tehranNow.getUTCDate(),
    23,
    59,
    59,
    999
  );
  return {
    gte: new Date(startMs - tehranOffsetMs),
    lte: new Date(endMs - tehranOffsetMs),
  };
}

function cleanUniqueTerms(raw: Array<string | null | undefined>): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const trimmed = (item || "").trim();
    if (!trimmed || trimmed.length < 2) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(trimmed);
  }
  return out;
}

function getOrCreateCacheEntry(clinicId: string): ClinicHintsCacheEntry {
  const existing = clinicHintsCache.get(clinicId);
  if (existing) return existing;

  if (clinicHintsCache.size >= MAX_CACHED_CLINICS) {
    const oldestKey = clinicHintsCache.keys().next().value;
    if (oldestKey) clinicHintsCache.delete(oldestKey);
  }

  const created: ClinicHintsCacheEntry = {};
  clinicHintsCache.set(clinicId, created);
  return created;
}

export function invalidateClinicSttHintsCache(clinicId: string): void {
  clinicHintsCache.delete(clinicId);
}

export async function getClinicSttPromptHints(params: {
  clinicId: string;
  pricingUnit: AiPricingUnit;
  domains?: AiDomainKey[];
}): Promise<{ hints: string; termsCount: number; fromCache: boolean }> {
  const { clinicId, pricingUnit } = params;
  const domains = params.domains ?? [];
  const hasDomainFilter = domains.length > 0;

  const needStatic = true;
  const needTodayClients =
    !hasDomainFilter ||
    domains.includes("CLIENTS") ||
    domains.includes("INVOICE") ||
    domains.includes("APPOINTMENTS");

  const entry = getOrCreateCacheEntry(clinicId);
  const now = Date.now();

  const isStaticFresh = Boolean(
    entry.staticBucket && now - entry.staticBucket.fetchedAt < STATIC_TTL_MS
  );
  const isTodayFresh =
    !needTodayClients ||
    Boolean(
      entry.todayBucket &&
        now - entry.todayBucket.fetchedAt < TODAY_CLIENTS_TTL_MS
    );

  const fromCache = isStaticFresh && isTodayFresh;

  await Promise.all([
    needStatic && !isStaticFresh
      ? (async () => {
          const [services, staff, products, terminals, creditProviders] =
            await Promise.all([
              prisma.service.findMany({
                where: { clinicId },
                select: { title: true },
                take: 10,
              }),
              prisma.clinicUser.findMany({
                where: { clinicId, isActive: true, deletedAt: null },
                select: { user: { select: { fullName: true } } },
                take: 8,
              }),
              prisma.clinicProduct.findMany({
                where: { clinicId },
                select: { name: true },
                take: 15,
              }),
              prisma.paymentTerminal.findMany({
                where: { clinicId, isActive: true },
                select: {
                  name: true,
                  bankAccount: { select: { bankName: true } },
                },
                take: 4,
              }),
              prisma.clinicCreditProvider.findMany({
                where: { clinicId, isActive: true },
                select: { title: true },
                take: 4,
              }),
            ]);

          entry.staticBucket = {
            fetchedAt: Date.now(),
            services: cleanUniqueTerms(services.map((s) => s.title)),
            staff: cleanUniqueTerms(staff.map((st) => st.user.fullName)),
            products: cleanUniqueTerms(products.map((p) => p.name)),
            terminals: cleanUniqueTerms(
              terminals.flatMap((t) => [t.name, t.bankAccount.bankName])
            ),
            creditProviders: cleanUniqueTerms(
              creditProviders.map((c) => c.title)
            ),
          };
        })()
      : Promise.resolve(),

    needTodayClients && !isTodayFresh
      ? (async () => {
          const todayRange = getTehranTodayRange();
          const todayAppointments = await prisma.appointment.findMany({
            where: {
              clinicId,
              date: todayRange,
            },
            select: {
              client: {
                select: {
                  fullName: true,
                  user: { select: { fullName: true } },
                },
              },
            },
            take: 10,
          });

          entry.todayBucket = {
            fetchedAt: Date.now(),
            clients: cleanUniqueTerms(
              todayAppointments.map(
                (a) => a.client.fullName || a.client.user.fullName
              )
            ),
          };
        })()
      : Promise.resolve(),
  ]);

  const sb = entry.staticBucket;
  const tb = entry.todayBucket;
  const isTokenBased = pricingUnit === AiPricingUnit.PER_1M_TOKENS;

  const maxTerms = isTokenBased ? 18 : 34;
  const maxChars = isTokenBased ? 240 : 450;

  const candidateTerms: string[] = [];

  if (!hasDomainFilter) {
    if (sb) {
      candidateTerms.push(
        ...sb.services.slice(0, isTokenBased ? 6 : 10),
        ...sb.creditProviders.slice(0, 3),
        ...sb.terminals.slice(0, isTokenBased ? 2 : 4),
        ...sb.staff.slice(0, isTokenBased ? 4 : 6),
        ...sb.products.slice(0, isTokenBased ? 5 : 10)
      );
    }
    if (tb) {
      candidateTerms.push(...tb.clients.slice(0, isTokenBased ? 4 : 8));
    }
  } else {
    if (domains.includes("INVOICE") && sb) {
      candidateTerms.push(
        ...sb.services.slice(0, 8),
        ...sb.creditProviders,
        ...sb.terminals,
        ...sb.staff.slice(0, 5),
        ...sb.products.slice(0, 5)
      );
      if (tb) candidateTerms.push(...tb.clients.slice(0, 6));
    }
    if (domains.includes("CLIENTS")) {
      if (tb) candidateTerms.push(...tb.clients.slice(0, 8));
      if (sb) candidateTerms.push(...sb.staff.slice(0, 6));
    }
    if (domains.includes("INVENTORY") && sb) {
      candidateTerms.push(...sb.products.slice(0, 14), ...sb.staff.slice(0, 4));
    }
    if (domains.includes("REPORTS") && sb) {
      candidateTerms.push(...sb.services.slice(0, 6), ...sb.staff.slice(0, 4));
    }
    if (domains.includes("CATALOG") && sb) {
      candidateTerms.push(
        ...sb.services.slice(0, 10),
        ...sb.products.slice(0, 8),
        ...sb.staff.slice(0, 4)
      );
    }
    if (domains.includes("APPOINTMENTS") && sb) {
      candidateTerms.push(...sb.services.slice(0, 8), ...sb.staff.slice(0, 6));
      if (tb) candidateTerms.push(...tb.clients.slice(0, 8));
    }
  }

  const deduped = cleanUniqueTerms(candidateTerms);
  const picked: string[] = [];
  let charLen = 0;

  for (const term of deduped) {
    if (picked.length >= maxTerms) break;
    const addition = term.length + (picked.length > 0 ? 2 : 0);
    if (charLen + addition > maxChars) break;
    picked.push(term);
    charLen += addition;
  }

  return {
    hints: picked.join("، "),
    termsCount: picked.length,
    fromCache,
  };
}
