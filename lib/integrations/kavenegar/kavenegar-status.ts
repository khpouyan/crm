// lib/kavenegar/kavenegar-status.ts
import { normalizeIranPhone } from "@/lib/localization/iranian-mobile";

export interface KavenegarStatusEntry {
  messageid: number;
  status: number;
  statustext: string;
  receptor?: string;
}

function getKavenegarApiKey(): string {
  const apiKey = process.env.KAVENEGAR_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("متغیر محیطی KAVENEGAR_API_KEY تنظیم نشده است.");
  }
  return apiKey;
}

export function formatKavenegarDeliveryLabel(statusCode: number | string): {
  label: string;
  isDelivered: boolean;
  isFailed: boolean;
} {
  const num = Number(statusCode);
  if (num === 10) {
    return {
      label: "رسیده به گیرنده (دلیور شده)",
      isDelivered: true,
      isFailed: false,
    };
  }
  if (num === 1 || num === 2) {
    return {
      label: "در صف ارسال",
      isDelivered: false,
      isFailed: false,
    };
  }
  if (num === 4 || num === 5) {
    return {
      label: "ارسال شده به مخابرات",
      isDelivered: false,
      isFailed: false,
    };
  }
  if (num === 6) {
    return {
      label: "خطای مخابراتی / ناموفق",
      isDelivered: false,
      isFailed: true,
    };
  }
  if (num === 11 || num === 13 || num === 14) {
    return {
      label: "نرسیده به گیرنده",
      isDelivered: false,
      isFailed: true,
    };
  }
  if (num === 100) {
    return {
      label: "منقضی‌شده در سامانه (بیش از ۴۸ ساعت) یا نامعتبر",
      isDelivered: false,
      isFailed: false,
    };
  }
  return {
    label: String(statusCode || "نامشخص"),
    isDelivered: false,
    isFailed: false,
  };
}

/**
 * دریافت وضعیت پیامک‌ها با شناسه یکتای messageid از کاوه‌نگار (حداکثر ۵۰۰ شناسه در هر فراخوانی)
 */
export async function getKavenegarSmsStatusByMessageIds(
  messageIds: Array<string | number>
): Promise<KavenegarStatusEntry[]> {
  const apiKey = getKavenegarApiKey();
  const cleanIds = Array.from(
    new Set(
      messageIds
        .map((id) => String(id ?? "").trim())
        .filter((id) => /^\d+$/.test(id))
    )
  );

  if (cleanIds.length === 0) return [];

  const results: KavenegarStatusEntry[] = [];
  const batchSize = 500;

  for (let i = 0; i < cleanIds.length; i += batchSize) {
    const chunk = cleanIds.slice(i, i + batchSize);
    const url = `https://api.kavenegar.com/v1/${apiKey}/sms/status.json?messageid=${encodeURIComponent(
      chunk.join(",")
    )}`;

    const res = await fetch(url, {
      method: "GET",
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });

    if (!res.ok) {
      throw new Error(`خطای HTTP در استعلام وضعیت کاوه‌نگار (${res.status})`);
    }

    const data = (await res.json()) as {
      return?: { status?: number; message?: string };
      entries?: Array<{
        messageid: number;
        status: number;
        statustext: string;
      }>;
    };

    if (data?.return?.status !== 200) {
      throw new Error(
        data?.return?.message || "خطای کاوه‌نگار در دریافت وضعیت پیامک‌ها"
      );
    }

    if (Array.isArray(data.entries)) {
      for (const entry of data.entries) {
        results.push({
          messageid: Number(entry.messageid),
          status: Number(entry.status),
          statustext: String(entry.statustext || ""),
        });
      }
    }
  }

  return results;
}

/**
 * دریافت لیست وضعیت پیام‌های ارسال‌شده به شماره گیرنده از کاوه‌نگار (بازه ۲۴ ساعته با startdate یونیکس)
 */
export async function getKavenegarSmsStatusByReceptor(params: {
  receptor: string;
  startDateUnix: number;
  endDateUnix?: number;
}): Promise<KavenegarStatusEntry[]> {
  const apiKey = getKavenegarApiKey();
  const normalizedPhone = normalizeIranPhone(params.receptor);
  const searchParams = new URLSearchParams({
    receptor: normalizedPhone,
    startdate: String(Math.floor(params.startDateUnix)),
  });

  if (params.endDateUnix) {
    searchParams.set("enddate", String(Math.floor(params.endDateUnix)));
  }

  const url = `https://api.kavenegar.com/v1/${apiKey}/sms/statusbyreceptor.json?${searchParams.toString()}`;

  const res = await fetch(url, {
    method: "GET",
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });

  if (!res.ok) {
    throw new Error(
      `خطای HTTP در استعلام وضعیت با شماره گیرنده (${res.status})`
    );
  }

  const data = (await res.json()) as {
    return?: { status?: number; message?: string };
    entries?: Array<{
      messageid: number;
      receptor?: string;
      status: number;
      statustext: string;
    }>;
  };

  if (data?.return?.status !== 200) {
    throw new Error(
      data?.return?.message ||
        "خطای کاوه‌نگار در دریافت وضعیت پیام‌های شماره گیرنده"
    );
  }

  return Array.isArray(data.entries)
    ? data.entries.map((e) => ({
        messageid: Number(e.messageid),
        receptor: e.receptor,
        status: Number(e.status),
        statustext: String(e.statustext || ""),
      }))
    : [];
}
