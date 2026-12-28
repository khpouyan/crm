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

export async function POST(req: Request) {
  try {
    const ctx = await getCurrentClinicContext();
    if (!ctx) {
      return NextResponse.json({ error: "دسترسی غیرمجاز" }, { status: 401 });
    }

    const contentType = req.headers.get("content-type") || "";
    let userText = "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const audio = formData.get("audio");
      const textOverride = formData.get("text");

      if (audio instanceof File && audio.size > 0) {
        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);
        const todayEnd = new Date();
        todayEnd.setHours(23, 59, 59, 999);

        // تزریق هوشمند اسامی خدمات، پرسنل و مراجعین امروز به Whisper برای دقت بالا
        const [services, staff, todayAppointments] = await Promise.all([
          prisma.service.findMany({
            where: { clinicId: ctx.clinicId },
            select: { title: true },
            take: 12,
          }),
          prisma.clinicUser.findMany({
            where: { clinicId: ctx.clinicId, isActive: true, deletedAt: null },
            select: { user: { select: { fullName: true } } },
            take: 10,
          }),
          prisma.appointment.findMany({
            where: {
              clinicId: ctx.clinicId,
              date: { gte: todayStart, lte: todayEnd },
            },
            select: {
              client: {
                select: { fullName: true, user: { select: { fullName: true } } },
              },
            },
            take: 12,
          }),
        ]);

        const hintTokens = [
          ...services.map((s) => s.title),
          ...staff.map((st) => st.user.fullName).filter(Boolean),
          ...todayAppointments
            .map((a) => a.client.fullName || a.client.user.fullName)
            .filter(Boolean),
        ];

        const hints = Array.from(new Set(hintTokens)).join("، ");
        userText = await transcribePersianAudio(audio, hints);
      } else if (typeof textOverride === "string") {
        userText = textOverride.trim();
      }
    } else {
      const body = (await req.json().catch(() => ({}))) as { text?: string };
      userText = body.text?.trim() || "";
    }

    if (!userText) {
      return NextResponse.json(
        { error: "متن یا فایل صوتی معتبری دریافت نشد." },
        { status: 400 }
      );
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
- ورودی ممکن است از تبدیل صدا به متن آمده باشد و غلط املایی جزئی در اسامی داشته باشد؛ ابزار search_clients و prepare_create_service جستجوی فازی دارند، پس اسم شنیده‌شده را مستقیما به ابزار بده.
- برای ثبت پرونده جدید از prepare_create_client و برای ثبت خدمت/فاکتور از prepare_create_service استفاده کن.`;

    const messages: ChatCompletionMessageParam[] = [
      { role: "system", content: systemPrompt },
      { role: "user", content: userText },
    ];

    const client = getLiaraAiClient();
    let draftAction: DraftAction | undefined;

    let finalReply = "";
    for (let step = 0; step < 3; step++) {
      const completion = await client.chat.completions.create({
        model: LLM_MODEL,
        messages,
        tools: CLINIC_INTERNAL_TOOLS,
        tool_choice: "auto",
        temperature: 0.2,
      });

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
