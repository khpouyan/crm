// lib/kavenegar/kavenegar-templates.ts
"use server";

export interface KavenegarRemoteTemplateDto {
  id: number | string;
  name: string;
  smsMessage?: string | null;
  callMessage?: string | null;
  primaryLineNumber?: string | null;
  secondaryLineNumber?: string | null;
  sendPriority?: string | null;
  switchTTL?: number | null;
  approvalStatus?: string | null;
}

export interface UpsertKavenegarTemplateParams {
  templateId?: string | number | null;
  name: string;
  sourceType: 0 | 1;
  sendMethod: 1 | 2;
  sourceUrl?: string;
  sourceName?: string;
  fallBackMethod?: 0 | 1 | 2 | 3;
  primaryLineNumber?: string;
  secondaryLineNumber?: string;
  switchTTL?: number | null;
  textMessage?: string;
  voiceMessage?: string;
}

function getKavenegarApiKey(): string {
  const key = process.env.KAVENEGAR_API_KEY;
  if (!key) {
    throw new Error("KAVENEGAR_API_KEY در محیط سرور تنظیم نشده است.");
  }
  return key;
}

export function sanitizeKavenegarTemplateName(
  rawName: string,
  clinicIdPrefix?: string | null
): string {
  const cleanPrefix = (clinicIdPrefix || "")
    .replace(/[^a-zA-Z0-9]/g, "");
  const cleanBase = (rawName || "")
    .replace(/[^a-zA-Z0-9]/g, "");

  if (!cleanBase) return "";
  if (cleanPrefix && !cleanBase.toLowerCase().startsWith(cleanPrefix.toLowerCase())) {
    return `${cleanPrefix}${cleanBase}`;
  }
  return cleanBase;
}

export function validateKavenegarTemplatePayload(params: {
  name: string;
  sendMethod: 1 | 2;
  fallBackMethod?: 0 | 1 | 2 | 3;
  switchTTL?: number | null;
  textMessage?: string;
  voiceMessage?: string;
}): { valid: boolean; error?: string } {
  if (!/^[A-Za-z0-9]+$/.test(params.name)) {
    return {
      valid: false,
      error:
        "نام الگو در کاوه‌نگار باید فقط انگلیسی و بدون فاصله یا کاراکتر (_) باشد.",
    };
  }

  const textMsg = (params.textMessage || "").trim();
  const voiceMsg = (params.voiceMessage || "").trim();
  const fb = params.fallBackMethod ?? 3;

  const needsSmsText = params.sendMethod === 1 || fb === 1;
  const needsVoiceText = params.sendMethod === 2 || fb === 2;

  if (needsSmsText && !textMsg.includes("%token")) {
    return {
      valid: false,
      error: "متن پیامک باید شامل توکن %token باشد.",
    };
  }

  if (
    needsVoiceText &&
    !voiceMsg.includes("%token") &&
    !voiceMsg.includes("$token")
  ) {
    return {
      valid: false,
      error: "متن پیام صوتی باید شامل توکن %token یا $token باشد.",
    };
  }

  if (fb === 1 || fb === 2) {
    const ttl = Number(params.switchTTL);
    if (!Number.isFinite(ttl) || ttl < 1 || ttl > 5) {
      return {
        valid: false,
        error:
          "در صورت فعال بودن روش جایگزین، مقدار switchTTL باید بین ۱ تا ۵ باشد.",
      };
    }
  }

  return { valid: true };
}

export async function listKavenegarTemplates(page = 1): Promise<{
  entries: KavenegarRemoteTemplateDto[];
}> {
  const apiKey = getKavenegarApiKey();
  const url = `https://api.kavenegar.com/v1/${apiKey}/verify/templatelist.json?page=${Math.max(
    1,
    page
  )}`;

  const res = await fetch(url, { method: "GET", cache: "no-store" });
  if (!res.ok) {
    throw new Error(`خطای HTTP کاوه‌نگار: ${res.status}`);
  }

  const data = await res.json();
  if (data.return?.status !== 200) {
    throw new Error(
      data.return?.message || "خطا در دریافت لیست الگوها از کاوه‌نگار"
    );
  }

  return {
    entries: Array.isArray(data.entries) ? data.entries : [],
  };
}

export async function getKavenegarTemplateById(
  id: string | number
): Promise<KavenegarRemoteTemplateDto | null> {
  const apiKey = getKavenegarApiKey();
  const url = `https://api.kavenegar.com/v1/${apiKey}/verify/gettemplate.json?id=${encodeURIComponent(
    String(id)
  )}`;

  const res = await fetch(url, { method: "GET", cache: "no-store" });
  if (!res.ok) {
    throw new Error(`خطای HTTP کاوه‌نگار: ${res.status}`);
  }

  const data = await res.json();
  if (data.return?.status !== 200) {
    throw new Error(data.return?.message || "خطا در دریافت الگو از کاوه‌نگار");
  }

  return data.entries || null;
}

export async function syncTemplateToKavenegar(
  params: UpsertKavenegarTemplateParams
): Promise<{ templateId: string; rawEntry: Record<string, unknown> }> {
  const apiKey = getKavenegarApiKey();
  const isUpdate = Boolean(params.templateId);
  const endpoint = isUpdate ? "updatetemplate.json" : "addtemplate.json";

  const searchParams = new URLSearchParams({
    name: params.name,
    sourceType: String(params.sourceType),
    sendMethod: String(params.sendMethod),
  });

  if (isUpdate && params.templateId) {
    searchParams.set("templateId", String(params.templateId));
  }

  if (params.sourceUrl) {
    searchParams.set("sourceUrl", params.sourceUrl);
  }
  if (params.sourceName) {
    searchParams.set("sourceName", params.sourceName);
  }
  if (params.fallBackMethod !== undefined) {
    searchParams.set("fallBackMethod", String(params.fallBackMethod));
  }
  if (params.primaryLineNumber) {
    searchParams.set("primaryLineNumber", params.primaryLineNumber);
  }
  if (params.secondaryLineNumber) {
    searchParams.set("secondaryLineNumber", params.secondaryLineNumber);
  }
  if (
    params.switchTTL !== undefined &&
    params.switchTTL !== null &&
    params.switchTTL >= 1 &&
    params.switchTTL <= 5
  ) {
    searchParams.set("switchTTL", String(params.switchTTL));
  }
  if (params.textMessage) {
    searchParams.set("textMessage", params.textMessage);
  }
  if (params.voiceMessage) {
    searchParams.set("voiceMessage", params.voiceMessage);
  }

  const url = `https://api.kavenegar.com/v1/${apiKey}/verify/${endpoint}?${searchParams.toString()}`;
  const res = await fetch(url, { method: "GET", cache: "no-store" });

  if (!res.ok) {
    throw new Error(`خطای HTTP کاوه‌نگار: ${res.status}`);
  }

  const data = await res.json();
  if (data.return?.status !== 200) {
    throw new Error(
      data.return?.message || "کاوه‌نگار درخواست ثبت/ویرایش الگو را رد کرد"
    );
  }

  const entry = (data.entries || {}) as Record<string, unknown>;
  const resolvedId = String(
    entry.templateid ?? entry.id ?? params.templateId ?? ""
  );

  return {
    templateId: resolvedId,
    rawEntry: entry,
  };
}

export async function deleteKavenegarTemplateById(
  id: string | number
): Promise<void> {
  const apiKey = getKavenegarApiKey();
  const url = `https://api.kavenegar.com/v1/${apiKey}/verify/deletetemplate.json?id=${encodeURIComponent(
    String(id)
  )}`;

  const res = await fetch(url, { method: "GET", cache: "no-store" });
  if (!res.ok) {
    throw new Error(`خطای HTTP کاوه‌نگار: ${res.status}`);
  }

  const data = await res.json();
  if (data.return?.status !== 200) {
    throw new Error(
      data.return?.message || "خطا در حذف الگو از پنل کاوه‌نگار"
    );
  }
}
