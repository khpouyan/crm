import OpenAI from "openai";

const apiKey = process.env.LIARA_API_KEY;
const baseURL = process.env.LIARA_AI_BASE_URL;

export const STT_MODEL = process.env.LIARA_STT_MODEL || "openai/whisper-large-v3";
export const LLM_MODEL = process.env.LIARA_LLM_MODEL || "openai/gpt-4.1-mini";

export function getLiaraAiClient() {
  if (!apiKey || !baseURL) {
    throw new Error(
      "متغیرهای محیطی LIARA_API_KEY یا LIARA_AI_BASE_URL تنظیم نشده‌اند."
    );
  }

  return new OpenAI({
    apiKey,
    baseURL,
  });
}

/**
 * تبدیل بافر فایل صوتی به متن فارسی با Whisper روی لیارا
 */
export async function transcribePersianAudio(
  file: File,
  clinicPromptHints?: string
): Promise<string> {
  const client = getLiaraAiClient();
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

  const { toFile } = await import("openai");
  const audioFile = await toFile(buffer, safeName, {
    type: baseMime,
  });

  const basePrompt =
    "بوتاکس، فیلر، ژل، لیزر الکساندرایت، مزوتراپی، پی‌آر‌پی، هایفو، فیشیال، پرونده، فاکتور، نوبت، موجودی انبار، تومان.";
  const prompt = clinicPromptHints
    ? `${basePrompt} ${clinicPromptHints}`
    : basePrompt;

  const transcription = await client.audio.transcriptions.create({
    model: STT_MODEL,
    file: audioFile,
    language: "fa",
    prompt,
  });

  return transcription.text?.trim() || "";
}
