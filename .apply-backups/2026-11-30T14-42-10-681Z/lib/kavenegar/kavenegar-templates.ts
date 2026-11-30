// lib/kavenegar/kavenegar-templates.ts

export type TemplateErrorSource = "SYSTEM" | "KAVENEGAR";

export class TemplateOperationError extends Error {
  public readonly source: TemplateErrorSource;
  public readonly kavenegarStatus?: number;

  constructor(
    source: TemplateErrorSource,
    message: string,
    kavenegarStatus?: number
  ) {
    const prefix =
      source === "KAVENEGAR" ? "[خطای کاوه‌نگار]" : "[خطای سیستم]";
    const cleanMessage = message.startsWith(prefix)
      ? message
      : `${prefix} ${message}`;
    super(cleanMessage);
    this.name = "TemplateOperationError";
    this.source = source;
    this.kavenegarStatus = kavenegarStatus;
  }
}

export function formatTemplateError(
  err: unknown,
  fallbackSystemMessage: string
): { error: string; errorSource: TemplateErrorSource } {
  if (err instanceof TemplateOperationError) {
    return {
      error: err.message,
      errorSource: err.source,
    };
  }
  const msg =
    err instanceof Error && err.message.trim()
      ? err.message.trim()
      : fallbackSystemMessage;
  return {
    error:
      msg.startsWith("[خطای کاوه‌نگار]") || msg.startsWith("[خطای سیستم]")
        ? msg
        : `[خطای سیستم] ${msg}`,
    errorSource: msg.startsWith("[خطای کاوه‌نگار]") ? "KAVENEGAR" : "SYSTEM",
  };
}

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
  raw?: Record<string, unknown>;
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
  const key = process.env.KAVENEGAR_API_KEY?.trim();
  if (!key) {
    throw new TemplateOperationError(
      "SYSTEM",
      "متغیر محیطی KAVENEGAR_API_KEY در سیستم تنظیم نشده است."
    );
  }
  return key;
}

async function parseKavenegarJsonSafely(
  res: Response
): Promise<Record<string, unknown>> {
  let rawText = "";
  try {
    rawText = await res.text();
  } catch (e) {
    throw new TemplateOperationError(
      "SYSTEM",
      `خطا در خواندن پاسخ شبکه از کاوه‌نگار: ${
        e instanceof Error ? e.message : "نامشخص"
      }`
    );
  }

  if (!rawText || !rawText.trim()) {
    throw new TemplateOperationError(
      "KAVENEGAR",
      `پاسخ خالی از کاوه‌نگار دریافت شد (HTTP ${res.status}).`,
      res.status
    );
  }

  try {
    return JSON.parse(rawText) as Record<string, unknown>;
  } catch {
    throw new TemplateOperationError(
      "KAVENEGAR",
      `پاسخ غیر-JSON از کاوه‌نگار دریافت شد (HTTP ${res.status}): ${rawText.slice(
        0,
        160
      )}`,
      res.status
    );
  }
}

function pickStringField(
  obj: Record<string, unknown>,
  keys: string[]
): string | null {
  for (const k of keys) {
    const val = obj[k];
    if (typeof val === "string" && val.trim() !== "") {
      return val;
    }
  }
  const lowerEntries = Object.entries(obj);
  for (const k of keys) {
    const found = lowerEntries.find(
      ([entryKey, val]) =>
        entryKey.toLowerCase() === k.toLowerCase() &&
        typeof val === "string" &&
        val.trim() !== ""
    );
    if (found && typeof found[1] === "string") {
      return found[1];
    }
  }
  return null;
}

function pickNumberField(
  obj: Record<string, unknown>,
  keys: string[]
): number | null {
  for (const k of keys) {
    const val = obj[k];
    if (typeof val === "number" && Number.isFinite(val)) return val;
    if (
      typeof val === "string" &&
      val.trim() !== "" &&
      !Number.isNaN(Number(val))
    ) {
      return Number(val);
    }
  }
  return null;
}

function mapRawToTemplateDto(raw: unknown): KavenegarRemoteTemplateDto | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;

  const idVal = obj.id ?? obj.ID ?? obj.templateid ?? obj.templateId ?? "";
  const nameVal = pickStringField(obj, ["name", "Name", "templateName"]) || "";
  if (!idVal && !nameVal) return null;

  const smsMessage = pickStringField(obj, [
    "smsMessage",
    "smsmessage",
    "textMessage",
    "textmessage",
    "message",
  ]);

  const callMessage = pickStringField(obj, [
    "callMessage",
    "callmessage",
    "voiceMessage",
    "voicemessage",
  ]);

  const primaryLineNumber = pickStringField(obj, [
    "primaryLineNumber",
    "primarylinenumber",
  ]);

  const secondaryLineNumber = pickStringField(obj, [
    "secondaryLineNumber",
    "secondarylinenumber",
  ]);

  const sendPriority = pickStringField(obj, [
    "sendPriority",
    "sendpriority",
    "sendMethod",
    "sendmethod",
  ]);

  const switchTTL = pickNumberField(obj, [
    "switchTTL",
    "switchttL",
    "switchttl",
  ]);

  const approvalStatus = pickStringField(obj, [
    "approvalStatus",
    "approvalstatus",
    "status",
    "statustext",
  ]);

  return {
    id: String(idVal),
    name: nameVal,
    smsMessage,
    callMessage,
    primaryLineNumber,
    secondaryLineNumber,
    sendPriority,
    switchTTL,
    approvalStatus,
    raw: obj,
  };
}

export function sanitizeKavenegarTemplateName(
  rawName: string,
  clinicIdPrefix?: string | null
): string {
  const cleanPrefix = (clinicIdPrefix || "").replace(/[^a-zA-Z0-9]/g, "");
  const cleanBase = (rawName || "").replace(/[^a-zA-Z0-9]/g, "");

  if (!cleanBase) return "";
  if (
    cleanPrefix &&
    !cleanBase.toLowerCase().startsWith(cleanPrefix.toLowerCase())
  ) {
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
        "[خطای سیستم] نام الگو باید فقط انگلیسی و بدون فاصله یا کاراکتر (_) باشد.",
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
      error: "[خطای سیستم] متن پیامک باید شامل توکن %token باشد.",
    };
  }

  if (
    needsVoiceText &&
    !voiceMsg.includes("%token") &&
    !voiceMsg.includes("$token")
  ) {
    return {
      valid: false,
      error:
        "[خطای سیستم] متن پیام صوتی باید شامل توکن %token یا $token باشد.",
    };
  }

  if (fb === 1 || fb === 2) {
    const ttl = Number(params.switchTTL);
    if (!Number.isFinite(ttl) || ttl < 1 || ttl > 5) {
      return {
        valid: false,
        error:
          "[خطای سیستم] در صورت فعال بودن روش جایگزین، مقدار switchTTL باید بین ۱ تا ۵ باشد.",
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

  let res: Response;
  try {
    res = await fetch(url, { method: "GET", cache: "no-store" });
  } catch (e) {
    throw new TemplateOperationError(
      "SYSTEM",
      `عدم امکان برقراری ارتباط با سرور کاوه‌نگار: ${
        e instanceof Error ? e.message : "خطای شبکه"
      }`
    );
  }

  const data = await parseKavenegarJsonSafely(res);
  const ret = (data.return || {}) as { status?: number; message?: string };
  const statusCode = Number(ret.status) || res.status;

  if (!res.ok || statusCode !== 200) {
    throw new TemplateOperationError(
      "KAVENEGAR",
      `دریافت لیست الگوها ناموفق بود (کد ${statusCode}): ${
        ret.message || "خطای نامشخص"
      }`,
      statusCode
    );
  }

  const rawList: unknown[] = Array.isArray(data.entries) ? data.entries : [];
  const entries = rawList
    .map((item: unknown) => mapRawToTemplateDto(item))
    .filter((item): item is KavenegarRemoteTemplateDto => Boolean(item));

  return { entries };
}

export async function getKavenegarTemplateById(
  id: string | number
): Promise<KavenegarRemoteTemplateDto | null> {
  const apiKey = getKavenegarApiKey();
  const url = `https://api.kavenegar.com/v1/${apiKey}/verify/gettemplate.json?id=${encodeURIComponent(
    String(id)
  )}`;

  let res: Response;
  try {
    res = await fetch(url, { method: "GET", cache: "no-store" });
  } catch (e) {
    throw new TemplateOperationError(
      "SYSTEM",
      `خطای شبکه هنگام دریافت جزئیات الگو از کاوه‌نگار: ${
        e instanceof Error ? e.message : "نامشخص"
      }`
    );
  }

  const data = await parseKavenegarJsonSafely(res);
  const ret = (data.return || {}) as { status?: number; message?: string };
  const statusCode = Number(ret.status) || res.status;

  if (!res.ok || statusCode !== 200) {
    throw new TemplateOperationError(
      "KAVENEGAR",
      `دریافت جزئیات الگو ناموفق بود (کد ${statusCode}): ${
        ret.message || "خطای نامشخص"
      }`,
      statusCode
    );
  }

  const single = Array.isArray(data.entries) ? data.entries[0] : data.entries;
  return mapRawToTemplateDto(single);
}

export async function syncTemplateToKavenegar(
  params: UpsertKavenegarTemplateParams
): Promise<{ templateId: string; rawEntry: Record<string, unknown> }> {
  const apiKey = getKavenegarApiKey();
  const cleanTemplateId =
    params.templateId !== undefined && params.templateId !== null
      ? String(params.templateId).trim()
      : "";
  const isUpdate = cleanTemplateId.length > 0;
  const endpoint = isUpdate ? "updatetemplate.json" : "addtemplate.json";

  const searchParams = new URLSearchParams({
    name: params.name,
    sourceType: String(params.sourceType === 1 ? 1 : 0),
    sendMethod: String(params.sendMethod === 2 ? 2 : 1),
  });

  if (isUpdate) {
    searchParams.set("templateId", cleanTemplateId);
  }

  if (params.sourceUrl && params.sourceUrl.trim()) {
    searchParams.set("sourceUrl", params.sourceUrl.trim());
  }
  if (params.sourceName && params.sourceName.trim()) {
    searchParams.set("sourceName", params.sourceName.trim());
  }
  if (params.fallBackMethod !== undefined) {
    searchParams.set("fallBackMethod", String(params.fallBackMethod));
  }
  if (params.primaryLineNumber && params.primaryLineNumber.trim()) {
    searchParams.set("primaryLineNumber", params.primaryLineNumber.trim());
  }
  if (params.secondaryLineNumber && params.secondaryLineNumber.trim()) {
    searchParams.set("secondaryLineNumber", params.secondaryLineNumber.trim());
  }
  if (
    params.switchTTL !== undefined &&
    params.switchTTL !== null &&
    params.switchTTL >= 1 &&
    params.switchTTL <= 5
  ) {
    searchParams.set("switchTTL", String(params.switchTTL));
  }
  if (params.textMessage && params.textMessage.trim()) {
    searchParams.set("textMessage", params.textMessage.trim());
  }
  if (params.voiceMessage && params.voiceMessage.trim()) {
    searchParams.set("voiceMessage", params.voiceMessage.trim());
  }

  const url = `https://api.kavenegar.com/v1/${apiKey}/verify/${endpoint}?${searchParams.toString()}`;

  let res: Response;
  try {
    res = await fetch(url, { method: "GET", cache: "no-store" });
  } catch (e) {
    throw new TemplateOperationError(
      "SYSTEM",
      `خطای شبکه هنگام ارسال الگو به کاوه‌نگار: ${
        e instanceof Error ? e.message : "نامشخص"
      }`
    );
  }

  const data = await parseKavenegarJsonSafely(res);
  const ret = (data.return || {}) as { status?: number; message?: string };
  const statusCode = Number(ret.status) || res.status;

  if (!res.ok || statusCode !== 200) {
    throw new TemplateOperationError(
      "KAVENEGAR",
      `ثبت/ویرایش الگو در کاوه‌نگار رد شد (کد ${statusCode}): ${
        ret.message || "خطای نامشخص"
      }`,
      statusCode
    );
  }

  const rawEntries = Array.isArray(data.entries)
    ? data.entries[0]
    : data.entries;
  const entry =
    rawEntries && typeof rawEntries === "object"
      ? (rawEntries as Record<string, unknown>)
      : {};
  const resolvedId = String(
    entry.templateid ??
      entry.templateId ??
      entry.id ??
      entry.ID ??
      cleanTemplateId ??
      ""
  ).trim();

  return {
    templateId: resolvedId,
    rawEntry: entry,
  };
}

export async function deleteKavenegarTemplateById(
  id: string | number
): Promise<{ deleted: boolean; endpoint404Empty: boolean }> {
  const apiKey = getKavenegarApiKey();
  const cleanId = String(id ?? "").trim();

  if (!cleanId || !/^\d+$/.test(cleanId)) {
    throw new TemplateOperationError(
      "SYSTEM",
      `شناسه عددی الگو در کاوه‌نگار نامعتبر یا خالی است (${cleanId || "خالی"}).`
    );
  }

  const url = `https://api.kavenegar.com/v1/${apiKey}/verify/deletetemplate.json?id=${encodeURIComponent(
    cleanId
  )}`;

  let res: Response;
  try {
    res = await fetch(url, { method: "GET", cache: "no-store" });
  } catch (e) {
    throw new TemplateOperationError(
      "SYSTEM",
      `خطای شبکه هنگام حذف الگو از کاوه‌نگار: ${
        e instanceof Error ? e.message : "نامشخص"
      }`
    );
  }

  let rawText = "";
  try {
    rawText = await res.text();
  } catch (e) {
    throw new TemplateOperationError(
      "SYSTEM",
      `خطا در خواندن پاسخ حذف از کاوه‌نگار: ${
        e instanceof Error ? e.message : "نامشخص"
      }`
    );
  }

  // کاوه‌نگار در برخی حساب‌ها یا الگوها روی deletetemplate پاسخ 404 خالی می‌دهد
  if (res.status === 404 && (!rawText || !rawText.trim())) {
    return { deleted: false, endpoint404Empty: true };
  }

  if (!rawText || !rawText.trim()) {
    throw new TemplateOperationError(
      "KAVENEGAR",
      `پاسخ خالی از کاوه‌نگار دریافت شد (HTTP ${res.status}).`,
      res.status
    );
  }

  let data: Record<string, unknown>;
  try {
    data = JSON.parse(rawText) as Record<string, unknown>;
  } catch {
    throw new TemplateOperationError(
      "KAVENEGAR",
      `پاسخ غیر-JSON از کاوه‌نگار دریافت شد (HTTP ${res.status}): ${rawText.slice(
        0,
        160
      )}`,
      res.status
    );
  }

  const ret = (data.return || {}) as { status?: number; message?: string };
  const statusCode = Number(ret.status) || res.status;

  if (!res.ok || statusCode !== 200) {
    throw new TemplateOperationError(
      "KAVENEGAR",
      `حذف الگو در کاوه‌نگار انجام نشد (شناسه ${cleanId}، کد ${statusCode}): ${
        ret.message || "خطای نامشخص"
      }`,
      statusCode
    );
  }

  return { deleted: true, endpoint404Empty: false };
}
