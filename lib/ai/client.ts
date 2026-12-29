import {
  extractTokenUsage,
  getAiClientForProvider,
  type AiProviderRuntimeConfig,
} from "@/lib/ai/providers";

export const STT_MODEL =
  process.env.LIARA_STT_MODEL || "openai/whisper-large-v3";
export const LLM_MODEL = process.env.LIARA_LLM_MODEL || "openai/gpt-4o-mini";

/**
 * تابع سازگار با کد قبلی (فعلاً تا فاز ۲ بدون تغییر استفاده می‌شود)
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
 * تبدیل فایل صوتی به متن فارسی با پشتیبانی از انتخاب پویا پروایدر و مدل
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
  const client = getAiClientForProvider(options?.provider ?? null);
  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  const allowedMimeTypes: Record<string, string> = {
    "audio/webm": "voice.webm",
    "audio/mp4": "voice.m4a",
    "audio/m4a": "voice.m4a",
    "audio/mpeg": "voice.mp3",
    "audio/mp3": "voice.mp3",
    "audio/wav": "voice.wav",
    "audio/ogg": "voice.ogg",
  };

  const baseMime = file.type.split(";")[0]?.trim() || "audio/webm";
  const safeName = allowedMimeTypes[baseMime] || "voice.webm";
  const targetModel = options?.modelKey || STT_MODEL;

  const { toFile } = await import("openai");

  const basePrompt =
    "بوتاکس، فیلر، ژل، لیزر الکساندرایت، مزوتراپی، پی‌آر‌پی، هایفو، فیشیال، پرونده، فاکتور، نوبت، موجودی انبار، تومان.";
  const prompt = options?.clinicPromptHints
    ? `${basePrompt} ${options.clinicPromptHints}`
    : basePrompt;

  // برآورد پشتیبان مدت زمان بر اساس سایز فایل (حدود 4KB/s برای webm/opus) اگر API مدت ندهد
  const estimatedBySizeSec = Math.max(1, Math.round(buffer.length / 4096));
  const fallbackSec =
    options?.fallbackDurationSeconds && options.fallbackDurationSeconds > 0
      ? options.fallbackDurationSeconds
      : estimatedBySizeSec;

  const makeUploadFile = () =>
    toFile(buffer, safeName, {
      type: baseMime,
    });

  let rawResponse: unknown;
  try {
    rawResponse = await client.audio.transcriptions.create(
      {
        model: targetModel,
        file: await makeUploadFile(),
        language: "fa",
        prompt,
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
        prompt,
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
