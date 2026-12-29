import { NextResponse } from "next/server";
import type { ChatCompletionMessageParam } from "openai/resources/chat/completions";
import { getCurrentClinicContext } from "@/lib/auth/session";
import { prisma } from "@/lib/core/prisma";
import {
  getLiaraAiClient,
  LLM_MODEL,
  transcribePersianAudio,
} from "@/lib/ai/client";
import {
  CLINIC_INTERNAL_TOOLS,
  executeClinicTool,
  type DraftAction,
} from "@/lib/ai/clinic-tools";

export const runtime = "nodejs";
export const maxDuration = 60;

interface ClientHistoryMessage {
  role: "user" | "assistant";
  content: string;
}

function sanitizeHistory(raw: unknown): ChatCompletionMessageParam[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (item): item is ClientHistoryMessage =>
        Boolean(item) &&
        typeof item === "object" &&
        ((item as ClientHistoryMessage).role === "user" ||
          (item as ClientHistoryMessage).role === "assistant") &&
        typeof (item as ClientHistoryMessage).content === "string" &&
        (item as ClientHistoryMessage).content.trim().length > 0
    )
    .slice(-10)
    .map((m) => ({
      role: m.role,
      content: m.content.trim().slice(0, 2000),
    }));
}

function isAbortError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return (
    error.name === "AbortError" ||
    error.name === "APIUserAbortError" ||
    error.message.toLowerCase().includes("aborted")
  );
}

export async function POST(req: Request) {
  try {
    const ctx = await getCurrentClinicContext();
    if (!ctx) {
      return NextResponse.json({ error: "دسترسی غیرمجاز" }, { status: 401 });
    }

    const contentType = req.headers.get("content-type") || "";
    let userText = "";
    let history: ChatCompletionMessageParam[] = [];
    let transcribeOnly = false;

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const audio = formData.get("audio");
      const textOverride = formData.get("text");
      const rawHistory = formData.get("history");
      const mode = formData.get("mode");

      transcribeOnly = mode === "transcribe_only";

      if (typeof rawHistory === "string" && rawHistory.trim()) {
        try {
          history = sanitizeHistory(JSON.parse(rawHistory));
        } catch {
          history = [];
        }
      }

      if (audio instanceof File && audio.size > 0) {
        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);
        const todayEnd = new Date();
        todayEnd.setHours(23, 59, 59, 999);

        const [
          services,
          staff,
          todayAppointments,
          products,
          terminals,
          creditProviders,
        ] = await Promise.all([
          prisma.service.findMany({
            where: { clinicId: ctx.clinicId },
            select: { title: true },
            take: 10,
          }),
          prisma.clinicUser.findMany({
            where: { clinicId: ctx.clinicId, isActive: true, deletedAt: null },
            select: { user: { select: { fullName: true } } },
            take: 8,
          }),
          prisma.appointment.findMany({
            where: {
              clinicId: ctx.clinicId,
              date: { gte: todayStart, lte: todayEnd },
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
          }),
          prisma.clinicProduct.findMany({
            where: { clinicId: ctx.clinicId },
            select: { name: true },
            take: 15,
          }),
          prisma.paymentTerminal.findMany({
            where: { clinicId: ctx.clinicId, isActive: true },
            select: { name: true, bankAccount: { select: { bankName: true } } },
            take: 4,
          }),
          prisma.clinicCreditProvider.findMany({
            where: { clinicId: ctx.clinicId, isActive: true },
            select: { title: true },
            take: 4,
          }),
        ]);

        if (req.signal.aborted) {
          return NextResponse.json({ aborted: true }, { status: 499 });
        }

        const hintTokens = [
          ...services.map((s) => s.title),
          ...products.map((p) => p.name),
          ...staff.map((st) => st.user.fullName).filter(Boolean),
          ...todayAppointments
            .map((a) => a.client.fullName || a.client.user.fullName)
            .filter(Boolean),
          ...terminals.flatMap((t) => [t.name, t.bankAccount.bankName]),
          ...creditProviders.map((c) => c.title),
        ];

        const hints = Array.from(new Set(hintTokens)).join("، ");
        userText = await transcribePersianAudio(audio, hints);
      } else if (typeof textOverride === "string") {
        userText = textOverride.trim();
      }
    } else {
      const body = (await req.json().catch(() => ({}))) as {
        text?: string;
        history?: unknown;
      };
      userText = body.text?.trim() || "";
      history = sanitizeHistory(body.history);
    }

    if (req.signal.aborted) {
      return NextResponse.json({ aborted: true }, { status: 499 });
    }

    if (!userText) {
      return NextResponse.json(
        { error: "متن یا فایل صوتی معتبری دریافت نشد." },
        { status: 400 }
      );
    }

    if (transcribeOnly) {
      return NextResponse.json({
        success: true,
        transcript: userText,
        transcribeOnly: true,
      });
    }

    const todayFa = new Intl.DateTimeFormat("fa-IR", {
      dateStyle: "full",
      timeZone: "Asia/Tehran",
    }).format(new Date());

    const systemPrompt = `تو دستیار هوشمند داخلی کلینیک «${ctx.clinic.name}» هستی.
امروز: ${todayFa}
کاربر فعلی: ${ctx.fullName || "پرسنل"} (${ctx.clinicUser.isOwner ? "مدیر کلینیک" : ctx.clinicUser.jobTitle})
قوانین:
- پاسخ‌ها را کوتاه، دقیق، حرفه‌ای و به زبان فارسی روان بنویس.
- مبالغ را با جداکننده سه‌رقمی و واحد «تومان» نمایش بده.
- ورودی ممکن است از تبدیل صدا به متن آمده باشد و غلط املایی جزئی در اسامی مراجعین، خدمات یا کالاها داشته باشد؛ ابزارها جستجوی فازی دارند.
- در مکالمه فارسی کلینیک، وقتی کاربر می‌گوید «۵۰۰ تومن» یا «۱۰۰ تومن» یا «۱۸۰۰»، منظورش «۵۰۰ هزار تومان (500000)»، «۱۰۰ هزار تومان (100000)» و «۱ میلیون و ۸۰۰ هزار تومان (1800000)» است. مبالغ را همیشه به تومان کامل (مثلا 500000) به ابزار بفرست.
- درباره ثبت خدمت و فاکتور (prepare_create_service):
  1. همیشه خدمات انجام‌شده را در آرایه services بفرست (برای یک خدمت آرایه ۱ عضوی و اگر مراجع هم‌زمان دو یا چند خدمت/زیرسرویس انجام داد، همه آن‌ها را در همین آرایه services بفرست تا یکجا در یک فاکتور ثبت شوند).
  2. مصرفی‌های دیفالت هر خدمت اصلی و هر زیرسرویس به صورت خودکار توسط سیستم اضافه و از انبار کسر می‌شوند؛ پس آن‌ها را در extraConsumables نگذار.
  3. فقط اگر کاربر صراحتا کالای مصرفی اضافی گفت (مثلا «یک سرنگ ژل اضافه هم زدیم» یا «۲ عدد گاز استریل هم مصرف شد»)، آن را در extraConsumables همان خدمت یا در extraConsumables کلی بفرست.
  4. اگر کاربر پرداخت ترکیبی گفت (مثلا ۵۰۰ نقد، ۱۰۰ کارتخوان ملت و بقیه با اسنپ‌پی)، همه را در آرایه payments بفرست و برای بخش «بقیه» مقدار isRemainder: true بگذار. اگر قیمت کل سرویس را نگفت، customPrice را خالی بگذار تا قیمت پیش‌فرض سرویس از دیتابیس خوانده شود.
  5. در پاسخ متنی پس از ساخت پیش‌نویس، خلاصه خدمات، مصرفی‌های دیفالت/اضافی لحاظ‌شده و مبلغ کل را خیلی کوتاه گزارش بده.
- درباره ثبت پرونده (prepare_create_client):
  1. هرگز مقدار nickname را از خودت حدس نزن یا پر نکن؛ فقط وقتی کاربر صراحتا گفته باشد ارسال کن.
  2. اگر ابزار status: "NEEDS_NICKNAME" برگرداند، فقط در یک جمله کوتاه اسم مستعار مراجع جدید را بپرس و هیچ سوال دیگری درباره شماره، کد ملی، تاریخ تولد، جنسیت، معرف یا توضیحات نپرس.
  3. به محض اینکه کاربر اسم مستعار را گفت، بلافاصله دوباره prepare_create_client را با حفظ تمام اطلاعات قبلی از تاریخچه گفتگو + nickname جدید صدا بزن.
- درباره انبار کالا:
  1. برای استعلام موجودی یک کالا از search_inventory_products و برای کالاهای تمام‌شده یا رو به اتمام از get_low_stock_products (با filter مناسب) استفاده کن.
  2. برای گزارش هزینه مصرفی، فروش ناخالص و سود فروش کالاها از get_inventory_sales_report و برای گزارش مصرف کالا در خدمات مراجعین از get_inventory_service_usage استفاده کن.
  3. برای تعریف یا ویرایش کالا از prepare_create_product، برای شارژ/ورود کالا از prepare_stock_in و برای کسر/خروج دستی از prepare_stock_out استفاده کن.
  4. در prepare_stock_in قیمت خرید (purchasePrice) قیمت هر واحد یا هر بسته است، نه جمع کل؛ اگر کاربر جمع کل فاکتور خرید را گفت (مثلا «۵ جعبه خریدم کلاً ۱۵ میلیون»)، قبل از ارسال به ابزار بر تعداد تقسیم کن (3000000). اگر کاربر قیمت خرید نگفت، آن را خالی بگذار تا در کارت تایید پر شود.
  5. اگر prepare_create_product وضعیت ALREADY_EXISTS برگرداند، بپرس آیا قصد شارژ موجودی دارد یا ویرایش مشخصات کالا.
- مهم: هرگاه تمام اطلاعات لازم برای ثبت پرونده یا ثبت خدمت/فاکتور یا عملیات انبار در پیام فعلی یا تاریخچه گفتگو وجود داشت، دیگر سوال متنی برای تایید نپرس و بلافاصله ابزار prepare_* را فراخوانی کن تا کارت تایید نهایی نمایش داده شود.`;

    const messages: ChatCompletionMessageParam[] = [
      { role: "system", content: systemPrompt },
      ...history,
      { role: "user", content: userText },
    ];

    const client = getLiaraAiClient();
    let draftAction: DraftAction | undefined;

    let finalReply = "";
    for (let step = 0; step < 4; step++) {
      if (req.signal.aborted) {
        return NextResponse.json({ aborted: true }, { status: 499 });
      }

      const completion = await client.chat.completions.create(
        {
          model: LLM_MODEL,
          messages,
          tools: CLINIC_INTERNAL_TOOLS,
          tool_choice: "auto",
          temperature: 0.2,
        },
        { signal: req.signal }
      );

      const assistantMessage = completion.choices[0]?.message;
      if (!assistantMessage) break;

      if (
        !assistantMessage.tool_calls ||
        assistantMessage.tool_calls.length === 0
      ) {
        finalReply = assistantMessage.content || "";
        break;
      }

      messages.push(assistantMessage);

      for (const toolCall of assistantMessage.tool_calls) {
        if (req.signal.aborted) {
          return NextResponse.json({ aborted: true }, { status: 499 });
        }
        if (toolCall.type !== "function") continue;
        let parsedArgs: Record<string, unknown> = {};
        try {
          parsedArgs = JSON.parse(toolCall.function.arguments || "{}");
        } catch {
          parsedArgs = {};
        }

        const result = await executeClinicTool(
          toolCall.function.name,
          parsedArgs,
          {
            clinicId: ctx.clinicId,
            clinicUserId: ctx.clinicUserId,
            clinicUser: ctx.clinicUser,
          }
        );

        if (result.draftAction) {
          draftAction = result.draftAction;
        }

        messages.push({
          role: "tool",
          tool_call_id: toolCall.id,
          content: JSON.stringify(result.data),
        });
      }
    }

    return NextResponse.json({
      success: true,
      transcript: userText,
      reply: finalReply || "درخواست پردازش شد.",
      draftAction: draftAction ?? null,
    });
  } catch (error) {
    if (req.signal.aborted || isAbortError(error)) {
      return NextResponse.json({ aborted: true }, { status: 499 });
    }
    console.error("AI Assistant Error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "خطا در ارتباط با دستیار هوشمند",
      },
      { status: 500 }
    );
  }
}
