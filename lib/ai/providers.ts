// lib/ai/providers.ts
import OpenAI from "openai";
import { AiProviderAdapter, type Prisma } from "@prisma/client";

export interface AiProviderRuntimeConfig {
  id: string;
  key: string;
  title: string;
  adapterType: AiProviderAdapter;
  baseUrl: string | null;
  apiKeyEnvName: string | null;
  defaultHeaders: Prisma.JsonValue | Record<string, string> | null;
  commissionPercent: number;
}

export interface NormalizedTokenUsage {
  promptTokens: number;
  cachedPromptTokens: number;
  uncachedPromptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

const clientCache = new Map<string, OpenAI>();

function isLocalUrl(url?: string | null): boolean {
  if (!url) return false;
  return (
    url.includes("://localhost") ||
    url.includes("://127.0.0.1") ||
    url.includes("://0.0.0.0")
  );
}

/**
 * تبدیل ایمن defaultHeaders از JsonValue پریزما به آبجکت هدرهای HTTP
 */
export function parseProviderHeaders(
  raw: Prisma.JsonValue | Record<string, string> | null | undefined
): Record<string, string> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const record = raw as unknown as Record<string, unknown>;
  const headers: Record<string, string> = {};
  for (const [key, value] of Object.entries(record)) {
    const cleanKey = key.trim();
    if (!cleanKey) continue;
    if (typeof value === "string" && value.trim()) {
      headers[cleanKey] = value.trim();
    }
  }
  return headers;
}

/**
 * بررسی تنظیم بودن کلید محیطی و آدرس پایه پروایدر بدون افشای مقدار واقعی کلید
 */
export function resolveProviderCredentials(
  provider?: AiProviderRuntimeConfig | null
): {
  apiKey: string;
  baseUrl: string | undefined;
  headers: Record<string, string>;
  isConfigured: boolean;
  missingReason?: string;
} {
  if (!provider) {
    const envKey = process.env.LIARA_API_KEY?.trim() || "";
    const envUrl = process.env.LIARA_AI_BASE_URL?.trim() || undefined;
    if (!envKey || !envUrl) {
      return {
        apiKey: "",
        baseUrl: envUrl,
        headers: {},
        isConfigured: false,
        missingReason:
          "متغیرهای محیطی LIARA_API_KEY یا LIARA_AI_BASE_URL تنظیم نشده‌اند.",
      };
    }
    return {
      apiKey: envKey,
      baseUrl: envUrl,
      headers: {},
      isConfigured: true,
    };
  }

  const isLiara = provider.key.toUpperCase() === "LIARA";
  const resolvedBaseUrl =
    provider.baseUrl?.trim() ||
    (isLiara ? process.env.LIARA_AI_BASE_URL?.trim() : undefined) ||
    undefined;

  const envName =
    provider.apiKeyEnvName?.trim() || (isLiara ? "LIARA_API_KEY" : "");
  const resolvedApiKey = envName ? process.env[envName]?.trim() || "" : "";
  const headers = parseProviderHeaders(provider.defaultHeaders);

  // سرورهای محلی (مثل Ollama یا vLLM) معمولاً نیاز به API Key واقعی ندارند
  if (!resolvedApiKey && isLocalUrl(resolvedBaseUrl)) {
    return {
      apiKey: "local-no-key",
      baseUrl: resolvedBaseUrl,
      headers,
      isConfigured: true,
    };
  }

  if (!resolvedApiKey) {
    return {
      apiKey: "",
      baseUrl: resolvedBaseUrl,
      headers,
      isConfigured: false,
      missingReason: envName
        ? `متغیر محیطی «${envName}» برای پروایدر «${provider.title}» تنظیم نشده است.`
        : `نام متغیر محیطی کلید API برای پروایدر «${provider.title}» تعریف نشده است.`,
    };
  }

  if (!resolvedBaseUrl && isLiara) {
    return {
      apiKey: resolvedApiKey,
      baseUrl: undefined,
      headers,
      isConfigured: false,
      missingReason:
        "آدرس پایه (Base URL) برای پروایدر لیارا تنظیم نشده است (در پنل ادمین یا LIARA_AI_BASE_URL).",
    };
  }

  return {
    apiKey: resolvedApiKey,
    baseUrl: resolvedBaseUrl,
    headers,
    isConfigured: true,
  };
}

/**
 * ساخت و کش‌کردن کلاینت استاندارد بر اساس پروایدر انتخاب‌شده
 * (قابل تعویض بین لیارا، OpenAI مستقیم، OpenRouter، AvalAI، Gemini OpenAI-compat و سرویس محلی)
 */
export function getAiClientForProvider(
  provider?: AiProviderRuntimeConfig | null
): OpenAI {
  if (
    provider &&
    provider.adapterType !== AiProviderAdapter.OPENAI_COMPATIBLE
  ) {
    throw new Error(
      `آداپتور «${provider.adapterType}» برای پروایدر «${provider.title}» هنوز پیاده‌سازی نشده است. فعلاً از آداپتور OPENAI_COMPATIBLE استفاده کنید.`
    );
  }

  const creds = resolveProviderCredentials(provider);
  if (!creds.isConfigured) {
    throw new Error(
      creds.missingReason || "پیکربندی پروایدر هوش مصنوعی ناقص است."
    );
  }

  const cacheKey = JSON.stringify({
    id: provider?.id ?? "ENV_LIARA",
    baseUrl: creds.baseUrl ?? "",
    apiKeyLen: creds.apiKey.length,
    apiKeySuffix: creds.apiKey.slice(-4),
    headers: creds.headers,
  });

  const cached = clientCache.get(cacheKey);
  if (cached) return cached;

  const client = new OpenAI({
    apiKey: creds.apiKey,
    baseURL: creds.baseUrl,
    defaultHeaders:
      Object.keys(creds.headers).length > 0 ? creds.headers : undefined,
  });

  clientCache.set(cacheKey, client);
  return client;
}

/**
 * استخراج یکدست توکن‌های ورودی، کش‌شده و خروجی از پاسخ پروایدرهای مختلف
 * (پشتیبانی از OpenAI، لیارا، OpenRouter، DeepSeek و Gemini OpenAI-compat)
 */
export function extractTokenUsage(rawUsage: unknown): NormalizedTokenUsage {
  if (!rawUsage || typeof rawUsage !== "object") {
    return {
      promptTokens: 0,
      cachedPromptTokens: 0,
      uncachedPromptTokens: 0,
      completionTokens: 0,
      totalTokens: 0,
    };
  }

  const u = rawUsage as {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
    input_tokens?: number;
    output_tokens?: number;
    prompt_cache_hit_tokens?: number;
    prompt_tokens_details?: { cached_tokens?: number };
    input_tokens_details?: { cached_tokens?: number };
  };

  const promptTokens = Math.max(
    0,
    Math.round(Number(u.prompt_tokens ?? u.input_tokens ?? 0) || 0)
  );
  const rawCached = Math.max(
    0,
    Math.round(
      Number(
        u.prompt_tokens_details?.cached_tokens ??
          u.input_tokens_details?.cached_tokens ??
          u.prompt_cache_hit_tokens ??
          0
      ) || 0
    )
  );
  const cachedPromptTokens = Math.min(promptTokens, rawCached);
  const uncachedPromptTokens = Math.max(0, promptTokens - cachedPromptTokens);
  const completionTokens = Math.max(
    0,
    Math.round(Number(u.completion_tokens ?? u.output_tokens ?? 0) || 0)
  );
  const totalTokens = Math.max(
    promptTokens + completionTokens,
    Math.round(Number(u.total_tokens ?? promptTokens + completionTokens) || 0)
  );

  return {
    promptTokens,
    cachedPromptTokens,
    uncachedPromptTokens,
    completionTokens,
    totalTokens,
  };
}
