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

export interface ProviderConnectionTestResult {
  ok: boolean;
  statusCode?: number;
  latencyMs: number;
  endpointTested?: string;
  modelsCount?: number;
  sampleModels?: string[];
  message: string;
  technicalError?: string;
  hint?: string;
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
 * تشخیص کاراکترهای غیرمجاز در هدرهای HTTP (مانند گیومه کج ” با کد 8221، حروف فارسی یا اینتر)
 */
export function findInvalidByteStringChar(value: string): {
  index: number;
  code: number;
  label: string;
} | null {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code === 10 || code === 13) {
      return { index: i, code, label: "کاراکتر خط جدید (Enter)" };
    }
    if (code > 255) {
      const isSmartQuote =
        code === 8220 || code === 8221 || code === 8216 || code === 8217;
      return {
        index: i,
        code,
        label: isSmartQuote
          ? "گیومه کج (“ یا ”)"
          : `کاراکتر غیرانگلیسی (کد یونیکد ${code})`,
      };
    }
  }
  return null;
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
 * بررسی تنظیم بودن کلید محیطی، سلامت کاراکترها و آدرس پایه پروایدر بدون افشای مقدار واقعی کلید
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
    const badKeyChar = findInvalidByteStringChar(envKey);
    if (badKeyChar) {
      return {
        apiKey: "",
        baseUrl: envUrl,
        headers: {},
        isConfigured: false,
        missingReason: `مقدار LIARA_API_KEY دارای ${badKeyChar.label} در موقعیت ${badKeyChar.index + 1} است. فایل .env را اصلاح و سرور را ری‌استارت کنید.`,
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

  for (const [hKey, hVal] of Object.entries(headers)) {
    const badKey = findInvalidByteStringChar(hKey);
    if (badKey) {
      return {
        apiKey: "",
        baseUrl: resolvedBaseUrl,
        headers,
        isConfigured: false,
        missingReason: `نام هدر سفارشی دارای ${badKey.label} است. فقط حروف انگلیسی مجاز است.`,
      };
    }
    const badVal = findInvalidByteStringChar(hVal);
    if (badVal) {
      return {
        apiKey: "",
        baseUrl: resolvedBaseUrl,
        headers,
        isConfigured: false,
        missingReason: `مقدار هدر سفارشی «${hKey}» دارای ${badVal.label} است. فقط کاراکترهای انگلیسی مجاز هستند.`,
      };
    }
  }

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

  const badApiKeyChar = findInvalidByteStringChar(resolvedApiKey);
  if (badApiKeyChar) {
    return {
      apiKey: "",
      baseUrl: resolvedBaseUrl,
      headers,
      isConfigured: false,
      missingReason: `کلید داخل متغیر «${envName}» دارای ${badApiKeyChar.label} در موقعیت ${badApiKeyChar.index + 1} است. کلید را در .env بدون گیومه کج ذخیره و سرور را ری‌استارت کنید.`,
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

function parseRemoteErrorBody(rawText: string): string {
  const trimmed = rawText.trim();
  if (!trimmed) return "";
  try {
    const parsed = JSON.parse(trimmed) as {
      error?:
        | string
        | {
            message?: string;
            code?: string | number;
            metadata?: { raw?: string };
          };
      message?: string;
      detail?: string;
    };
    if (typeof parsed.error === "string") return parsed.error;
    return (
      parsed.error?.message ||
      parsed.error?.metadata?.raw ||
      parsed.message ||
      parsed.detail ||
      trimmed.slice(0, 300)
    );
  } catch {
    return trimmed.slice(0, 300);
  }
}

function buildHttpErrorDiagnostics(status: number, remoteError: string): {
  message: string;
  hint: string;
} {
  switch (status) {
    case 401:
      return {
        message: "احراز هویت ناموفق بود (401 Unauthorized).",
        hint: "مقدار کلید API در فایل .env را بررسی کنید (اشتباه، منقضی‌شده یا فضای خالی/گیومه اضافه) و پس از اصلاح سرور را ری‌استارت کنید.",
      };
    case 402:
      return {
        message: "اعتبار حساب پروایدر کافی نیست (402 Payment Required).",
        hint: "موجودی حساب کاربری خود را در پنل پروایدر شارژ کنید.",
      };
    case 403:
      return {
        message: "دسترسی توسط پروایدر مسدود یا رد شد (403 Forbidden).",
        hint: "احتمال محدودیت IP/تحریم سرور یا نداشتن مجوز کلید API وجود دارد.",
      };
    case 404:
      return {
        message: "مسیر اندپوینت پیدا نشد (404 Not Found).",
        hint: "آدرس Base URL پروایدر را بررسی کنید (معمولاً باید به /v1 یا /api/v1 ختم شود).",
      };
    case 429:
      return {
        message: "سقف مجاز درخواست پروایدر پر شده است (429 Rate Limit).",
        hint: "چند لحظه صبر کنید یا سقف درخواست/شارژ اکانت پروایدر را چک کنید.",
      };
    default:
      if (status >= 500) {
        return {
          message: `خطای داخلی سرور پروایدر (${status}).`,
          hint: "سرویس پروایدر موقتاً دچار اختلال است؛ چند دقیقه بعد دوباره تست کنید.",
        };
      }
      return {
        message: `پروایدر خطای HTTP ${status} برگرداند.`,
        hint: remoteError
          ? "متن خطای فنی زیر را بررسی کنید."
          : "تنظیمات Base URL و هدرهای سفارشی را بررسی کنید.",
      };
  }
}

/**
 * تست زنده اتصال به پروایدر هوش مصنوعی با نمایش زمان پاسخ‌دهی و تشخیص دقیق خطاها
 */
export async function testAiProviderConnection(
  provider: AiProviderRuntimeConfig,
  options?: { testModelKey?: string | null }
): Promise<ProviderConnectionTestResult> {
  const startedAt = Date.now();

  if (provider.adapterType !== AiProviderAdapter.OPENAI_COMPATIBLE) {
    return {
      ok: false,
      latencyMs: Date.now() - startedAt,
      message: `آداپتور «${provider.adapterType}» هنوز پیاده‌سازی نشده است.`,
      hint: "نوع آداپتور پروایدر را روی OPENAI_COMPATIBLE قرار دهید.",
    };
  }

  const creds = resolveProviderCredentials(provider);
  if (!creds.isConfigured) {
    return {
      ok: false,
      latencyMs: Date.now() - startedAt,
      message: creds.missingReason || "پیکربندی پروایدر ناقص است.",
      hint: "متغیر محیطی را در فایل .env سرور بررسی کنید و پس از ذخیره، سرور را ری‌استارت نمایید.",
    };
  }

  const rawBaseUrl =
    creds.baseUrl ||
    (provider.key.toUpperCase() === "OPENAI"
      ? "https://api.openai.com/v1"
      : "");

  if (!rawBaseUrl) {
    return {
      ok: false,
      latencyMs: Date.now() - startedAt,
      message: "آدرس Base URL برای این پروایدر ثبت نشده است.",
      hint: "در فرم ویرایش پروایدر، Base URL معتبر (شروع با https://) وارد کنید.",
    };
  }

  let cleanBaseUrl = "";
  try {
    const parsedUrl = new URL(rawBaseUrl);
    cleanBaseUrl = parsedUrl.toString().replace(/\/+$/, "");
  } catch {
    return {
      ok: false,
      latencyMs: Date.now() - startedAt,
      message: `فرمت Base URL نامعتبر است: ${rawBaseUrl}`,
      hint: "آدرس باید کامل باشد؛ مثلاً https://openrouter.ai/api/v1",
    };
  }

  const isOpenRouter =
    provider.key.toUpperCase() === "OPENROUTER" ||
    cleanBaseUrl.toLowerCase().includes("openrouter.ai");

  const headers: Record<string, string> = {
    Accept: "application/json",
    ...creds.headers,
    Authorization: `Bearer ${creds.apiKey}`,
  };

  const fetchWithTimeout = async (url: string, init: RequestInit) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      return await fetch(url, {
        ...init,
        cache: "no-store",
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    // برای OpenRouter اندپوینت /auth/key واقعاً کلید API را اعتبارسنجی می‌کند (برخلاف /models که عمومی است)
    if (isOpenRouter) {
      const authEndpoint = `${cleanBaseUrl}/auth/key`;
      const res = await fetchWithTimeout(authEndpoint, {
        method: "GET",
        headers,
      });
      const latencyMs = Date.now() - startedAt;
      const bodyText = await res.text();

      if (!res.ok) {
        const remoteErr = parseRemoteErrorBody(bodyText);
        const diag = buildHttpErrorDiagnostics(res.status, remoteErr);
        return {
          ok: false,
          statusCode: res.status,
          latencyMs,
          endpointTested: authEndpoint,
          message: diag.message,
          technicalError: remoteErr || `HTTP ${res.status}`,
          hint: diag.hint,
        };
      }

      let keyMeta = "";
      try {
        const parsed = JSON.parse(bodyText) as {
          data?: {
            label?: string;
            limit?: number | null;
            limit_remaining?: number | null;
            usage?: number;
          };
        };
        const d = parsed.data;
        if (d) {
          const parts: string[] = [];
          if (d.label) parts.push(`برچسب کلید: ${d.label}`);
          if (typeof d.usage === "number") {
            parts.push(`مصرف کلید: $${d.usage.toFixed(4)}`);
          }
          if (typeof d.limit_remaining === "number") {
            parts.push(`باقی‌مانده سقف: $${d.limit_remaining.toFixed(4)}`);
          }
          if (parts.length > 0) keyMeta = ` (${parts.join(" • ")})`;
        }
      } catch {
        // ignore parse issues
      }

      return {
        ok: true,
        statusCode: res.status,
        latencyMs,
        endpointTested: authEndpoint,
        message: `اتصال به OpenRouter و اعتبار کلید API تایید شد${keyMeta}.`,
      };
    }

    // برای سایر پروایدرهای OpenAI-compatible (لیارا، OpenAI مستقیم، AvalAI و...)
    const modelsEndpoint = `${cleanBaseUrl}/models`;
    const res = await fetchWithTimeout(modelsEndpoint, {
      method: "GET",
      headers,
    });
    const bodyText = await res.text();

    if (res.ok) {
      const latencyMs = Date.now() - startedAt;
      let modelsCount = 0;
      let sampleModels: string[] = [];
      try {
        const parsed = JSON.parse(bodyText) as {
          data?: Array<{ id?: string }>;
        };
        if (Array.isArray(parsed.data)) {
          modelsCount = parsed.data.length;
          sampleModels = parsed.data
            .map((m) => m.id)
            .filter((id): id is string => Boolean(id))
            .slice(0, 5);
        }
      } catch {
        // ignore non-standard list shape
      }

      return {
        ok: true,
        statusCode: res.status,
        latencyMs,
        endpointTested: modelsEndpoint,
        modelsCount,
        sampleModels,
        message:
          modelsCount > 0
            ? `اتصال موفق بود؛ ${modelsCount.toLocaleString("fa-IR")} مدل روی این پروایدر در دسترس است.`
            : "اتصال به پروایدر با موفقیت تایید شد.",
      };
    }

    // اگر پروایدر اندپوینت /models را پشتیبانی نمی‌کرد (404/405) و مدل LLM فعال داشت، یک ping خیلی کوچک می‌زنیم
    if (
      (res.status === 404 || res.status === 405) &&
      options?.testModelKey
    ) {
      const chatEndpoint = `${cleanBaseUrl}/chat/completions`;
      const chatRes = await fetchWithTimeout(chatEndpoint, {
        method: "POST",
        headers: {
          ...headers,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: options.testModelKey,
          messages: [{ role: "user", content: "ping" }],
          max_tokens: 1,
        }),
      });
      const latencyMs = Date.now() - startedAt;
      const chatBody = await chatRes.text();

      if (chatRes.ok) {
        return {
          ok: true,
          statusCode: chatRes.status,
          latencyMs,
          endpointTested: chatEndpoint,
          message: `اتصال موفق بود (تست از طریق مدل ${options.testModelKey}).`,
        };
      }

      const remoteErr = parseRemoteErrorBody(chatBody);
      const diag = buildHttpErrorDiagnostics(chatRes.status, remoteErr);
      return {
        ok: false,
        statusCode: chatRes.status,
        latencyMs,
        endpointTested: chatEndpoint,
        message: diag.message,
        technicalError: remoteErr || `HTTP ${chatRes.status}`,
        hint: diag.hint,
      };
    }

    const latencyMs = Date.now() - startedAt;
    const remoteErr = parseRemoteErrorBody(bodyText);
    const diag = buildHttpErrorDiagnostics(res.status, remoteErr);
    return {
      ok: false,
      statusCode: res.status,
      latencyMs,
      endpointTested: modelsEndpoint,
      message: diag.message,
      technicalError: remoteErr || `HTTP ${res.status}`,
      hint: diag.hint,
    };
  } catch (err) {
    const latencyMs = Date.now() - startedAt;
    const errName = err instanceof Error ? err.name : "";
    const errMsg = err instanceof Error ? err.message : String(err);

    if (errName === "AbortError" || errMsg.toLowerCase().includes("abort")) {
      return {
        ok: false,
        latencyMs,
        message: "تایم‌اوت اتصال (پاسخی ظرف ۱۲ ثانیه از پروایدر دریافت نشد).",
        technicalError: errMsg,
        hint: "ممکن است دامنه پروایدر از سرور شما فیلتر/کند باشد یا Base URL اشتباه باشد.",
      };
    }

    return {
      ok: false,
      latencyMs,
      message: "برقراری ارتباط شبکه‌ای با سرور پروایدر ناموفق بود.",
      technicalError: errMsg,
      hint: "درست بودن Base URL، اتصال اینترنت سرور و نبودن محدودیت فایروال/DNS را بررسی کنید.",
    };
  }
}

/**
 * استخراج یکدست توکن‌های ورودی، کش‌شده و خروجی از پاسخ پروایدرهای مختلف
 * (پشتیبانی از OpenAI، لیارا، OpenRouter، DeepSeek و Gemini)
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
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    cachedContentTokenCount?: number;
    totalTokenCount?: number;
    prompt_cache_hit_tokens?: number;
    prompt_tokens_details?: { cached_tokens?: number; audio_tokens?: number };
    input_tokens_details?: { cached_tokens?: number; audio_tokens?: number };
  };

  const rawPrompt = Number(
    u.prompt_tokens ??
      u.input_tokens ??
      u.promptTokenCount ??
      u.prompt_tokens_details?.audio_tokens ??
      u.input_tokens_details?.audio_tokens ??
      0
  );
  const promptTokens = Math.max(0, Math.round(rawPrompt || 0));

  const rawCached = Math.max(
    0,
    Math.round(
      Number(
        u.prompt_tokens_details?.cached_tokens ??
          u.input_tokens_details?.cached_tokens ??
          u.prompt_cache_hit_tokens ??
          u.cachedContentTokenCount ??
          0
      ) || 0
    )
  );
  const cachedPromptTokens = Math.min(promptTokens, rawCached);
  const uncachedPromptTokens = Math.max(0, promptTokens - cachedPromptTokens);
  const completionTokens = Math.max(
    0,
    Math.round(
      Number(
        u.completion_tokens ?? u.output_tokens ?? u.candidatesTokenCount ?? 0
      ) || 0
    )
  );
  const totalTokens = Math.max(
    promptTokens + completionTokens,
    Math.round(
      Number(
        u.total_tokens ?? u.totalTokenCount ?? promptTokens + completionTokens
      ) || 0
    )
  );

  return {
    promptTokens,
    cachedPromptTokens,
    uncachedPromptTokens,
    completionTokens,
    totalTokens,
  };
}