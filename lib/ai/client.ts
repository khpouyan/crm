import type { ChatCompletionMessageParam } from "openai/resources/chat/completions";
import {
  extractTokenUsage,
  getAiClientForProvider,
  resolveProviderCredentials,
  type AiProviderRuntimeConfig,
} from "@/lib/ai/providers";

export const STT_MODEL =
  process.env.LIARA_STT_MODEL || "openai/whisper-large-v3";
export const LLM_MODEL = process.env.LIARA_LLM_MODEL || "openai/gpt-4o-mini";

/**
 * تابع سازگار با کد قبلی
 */
export function getLiaraAiClient() {
  return getAiClientForProvider(null);
}

export { getAiClientForProvider, extractTokenUsage };
export type { AiProviderRuntimeConfig };

export interface TranscriptionWithUsageResult {
  text: string;
  durationSeconds: number;
  promptTokens: number;
  cachedPromptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

/**
 * تشخیص مدل‌های چندرسانه‌ای (مثل Gemini یا GPT Audio) که صدا را از طریق chat/completions دریافت می‌کنند
 */
function isMultimodalChatSttModel(modelKey: string): boolean {
  const key = modelKey.toLowerCase();
  if (key.includes("whisper") || key.includes("transcribe")) {
    return false;
  }
  return (
    key.includes("gemini") ||
    key.includes("gpt-audio") ||
    key.includes("audio-preview")
  );
}

function isOpenRouterProvider(
  provider?: AiProviderRuntimeConfig | null,
  baseUrl?: string
): boolean {
  if (provider?.key?.toUpperCase() === "OPENROUTER") return true;
  if (baseUrl && baseUrl.toLowerCase().includes("openrouter.ai")) return true;
  return false;
}

function extractRemoteErrorMessage(rawText: string, status: number): string {
  try {
    const parsed = JSON.parse(rawText) as {
      error?: { message?: string; metadata?: { raw?: string } } | string;
      message?: string;
    };
    if (typeof parsed.error === "string") return parsed.error;
    const msg =
      parsed.error?.message ||
      parsed.error?.metadata?.raw ||
      parsed.message ||
      rawText;
    return `خطای OpenRouter (${status}): ${msg}`;
  } catch {
    return `خطای OpenRouter (${status}): ${rawText.slice(0, 240)}`;
  }
}

/**
 * تبدیل فایل صوتی به متن فارسی با پشتیبانی از:
 * 1) مدل‌های چندرسانه‌ای (Gemini) روی chat/completions
 * 2) مدل‌های اختصاصی STT روی OpenRouter با فرمت رسمی JSON + input_audio (مثل microsoft/mai-transcribe-2.5)
 * 3) مدل‌های استاندارد Whisper روی لیارا / OpenAI با multipart/form-data
 */
export async function transcribePersianAudioWithUsage(
  file: File,
  options?: {
    clinicPromptHints?: string;
    modelKey?: string;
    provider?: AiProviderRuntimeConfig | null;
    fallbackDurationSeconds?: number;
    signal?: AbortSignal;
  }
): Promise<TranscriptionWithUsageResult> {
  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  // OpenRouter فرمت‌های wav, mp3, flac, m4a, ogg, webm, aac را می‌پذیرد (نه mp4)
  const mimeMap: Record<string, { fileName: string; audioFormat: string }> = {
    "audio/webm": { fileName: "voice.webm", audioFormat: "webm" },
    "audio/mp4": { fileName: "voice.m4a", audioFormat: "m4a" },
    "audio/m4a": { fileName: "voice.m4a", audioFormat: "m4a" },
    "audio/x-m4a": { fileName: "voice.m4a", audioFormat: "m4a" },
    "audio/mpeg": { fileName: "voice.mp3", audioFormat: "mp3" },
    "audio/mp3": { fileName: "voice.mp3", audioFormat: "mp3" },
    "audio/wav": { fileName: "voice.wav", audioFormat: "wav" },
    "audio/x-wav": { fileName: "voice.wav", audioFormat: "wav" },
    "audio/ogg": { fileName: "voice.ogg", audioFormat: "ogg" },
    "audio/aac": { fileName: "voice.aac", audioFormat: "aac" },
    "audio/flac": { fileName: "voice.flac", audioFormat: "flac" },
  };

  const baseMime = file.type.split(";")[0]?.trim().toLowerCase() || "audio/webm";
  const mapped = mimeMap[baseMime] || {
    fileName: "voice.webm",
    audioFormat: "webm",
  };
  const targetModel = options?.modelKey || STT_MODEL;

  const basePrompt =
    "بوتاکس، فیلر، ژل، لیزر الکساندرایت، مزوتراپی، پی‌آر‌پی، هایفو، فیشیال، پرونده، فاکتور، نوبت، موجودی انبار، تومان.";
  const hints = options?.clinicPromptHints
    ? `${basePrompt} ${options.clinicPromptHints}`
    : basePrompt;

  const estimatedBySizeSec = Math.max(1, Math.round(buffer.length / 4096));
  const fallbackSec =
    options?.fallbackDurationSeconds && options.fallbackDurationSeconds > 0
      ? options.fallbackDurationSeconds
      : estimatedBySizeSec;

  // مسیر ۱: مدل‌های چندرسانه‌ای (مثل google/gemini-2.5-flash-lite) روی chat/completions
  if (isMultimodalChatSttModel(targetModel)) {
    const client = getAiClientForProvider(options?.provider ?? null);
    const base64Audio = buffer.toString("base64");

    const messages: ChatCompletionMessageParam[] = [
      {
        role: "user",
        content: [
          {
            type: "text",
            text: `فایل صوتی زیر را دقیقاً به متن فارسی تایپ‌شده تبدیل کن.
قوانین سخت‌گیرانه:
- فقط و فقط عین متن گفته‌شده را برگردان؛ هیچ مقدمه، توضیح، ترجمه، گیومه یا پاسخی به دستور کاربر ننویس.
- اگر صدا خالی یا کاملاً نامفهوم بود، رشته خالی برگردان.
- اسامی و اصطلاحات رایج این کلینیک برای املای دقیق‌تر: ${hints}`,
          },
          {
            type: "input_audio",
            input_audio: {
              data: base64Audio,
              format: mapped.audioFormat as "wav" | "mp3",
            },
          },
        ],
      },
    ];

    const completion = await client.chat.completions.create(
      {
        model: targetModel,
        messages,
        temperature: 0,
      },
      { signal: options?.signal }
    );

    const rawText = completion.choices[0]?.message?.content;
    const text =
      typeof rawText === "string"
        ? rawText.trim().replace(/^["«]|["»]$/g, "").trim()
        : "";

    const tokenUsage = extractTokenUsage(completion.usage);

    return {
      text,
      durationSeconds: fallbackSec,
      promptTokens: tokenUsage.promptTokens,
      cachedPromptTokens: tokenUsage.cachedPromptTokens,
      completionTokens: tokenUsage.completionTokens,
      totalTokens: tokenUsage.totalTokens,
    };
  }

  // مسیر ۲: اندپوینت اختصاصی OpenRouter STT (فرمت رسمی JSON + base64 input_audio)
  const creds = resolveProviderCredentials(options?.provider ?? null);
  if (isOpenRouterProvider(options?.provider, creds.baseUrl)) {
    if (!creds.isConfigured) {
      throw new Error(
        creds.missingReason || "پیکربندی پروایدر OpenRouter ناقص است."
      );
    }

    const endpoint = `${(creds.baseUrl || "https://openrouter.ai/api/v1").replace(/\/+$/, "")}/audio/transcriptions`;
    const base64Audio = buffer.toString("base64");

    const callOpenRouterStt = async (payload: Record<string, unknown>) => {
      return fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${creds.apiKey}`,
          ...creds.headers,
        },
        body: JSON.stringify(payload),
        signal: options?.signal,
      });
    };

    const basePayload = {
      model: targetModel,
      input_audio: {
        data: base64Audio,
        format: mapped.audioFormat,
      },
      language: "fa",
    };

    let response = await callOpenRouterStt({
      ...basePayload,
      response_format: "verbose_json",
    });

    // برخی مدل‌های STT روی OpenRouter فقط response_format پیش‌فرض (json) را قبول می‌کنند
    if (response.status === 400 && !options?.signal?.aborted) {
      response = await callOpenRouterStt(basePayload);
    }

    if (!response.ok) {
      const errBody = await response.text();
      throw new Error(extractRemoteErrorMessage(errBody, response.status));
    }

    const resObj = (await response.json()) as {
      text?: string;
      duration?: number;
      usage?: { seconds?: number } & Record<string, unknown>;
    };

    const durationSeconds =
      typeof resObj.duration === "number" && resObj.duration > 0
        ? resObj.duration
        : typeof resObj.usage?.seconds === "number" && resObj.usage.seconds > 0
        ? resObj.usage.seconds
        : fallbackSec;

    const tokenUsage = extractTokenUsage(resObj.usage);

    return {
      text: resObj.text?.trim() || "",
      durationSeconds,
      promptTokens: tokenUsage.promptTokens,
      cachedPromptTokens: tokenUsage.cachedPromptTokens,
      completionTokens: tokenUsage.completionTokens,
      totalTokens: tokenUsage.totalTokens,
    };
  }

  // مسیر ۳: مدل‌های استاندارد OpenAI / لیارا با multipart/form-data
  const client = getAiClientForProvider(options?.provider ?? null);
  const { toFile } = await import("openai");
  const makeUploadFile = () =>
    toFile(buffer, mapped.fileName, {
      type: baseMime,
    });

  let rawResponse: unknown;
  try {
    rawResponse = await client.audio.transcriptions.create(
      {
        model: targetModel,
        file: await makeUploadFile(),
        language: "fa",
        prompt: hints,
        response_format: "verbose_json",
      },
      { signal: options?.signal }
    );
  } catch (err) {
    if (options?.signal?.aborted) {
      throw err;
    }
    rawResponse = await client.audio.transcriptions.create(
      {
        model: targetModel,
        file: await makeUploadFile(),
        language: "fa",
        prompt: hints,
      },
      { signal: options?.signal }
    );
  }

  const resObj = (rawResponse ?? {}) as {
    text?: string;
    duration?: number;
    usage?: { seconds?: number } & Record<string, unknown>;
  };

  const durationSeconds =
    typeof resObj.duration === "number" && resObj.duration > 0
      ? resObj.duration
      : typeof resObj.usage?.seconds === "number" && resObj.usage.seconds > 0
      ? resObj.usage.seconds
      : fallbackSec;

  const tokenUsage = extractTokenUsage(resObj.usage);

  return {
    text: resObj.text?.trim() || "",
    durationSeconds,
    promptTokens: tokenUsage.promptTokens,
    cachedPromptTokens: tokenUsage.cachedPromptTokens,
    completionTokens: tokenUsage.completionTokens,
    totalTokens: tokenUsage.totalTokens,
  };
}

/**
 * نسخه سازگار با کد قبلی
 */
export async function transcribePersianAudio(
  file: File,
  clinicPromptHints?: string
): Promise<string> {
  const result = await transcribePersianAudioWithUsage(file, {
    clinicPromptHints,
  });
  return result.text;
}