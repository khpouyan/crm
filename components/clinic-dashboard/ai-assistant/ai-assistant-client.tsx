"use client";

import { useEffect, useRef, useState } from "react";
import {
  Mic,
  Square,
  Send,
  Loader2,
  CheckCircle2,
  Sparkles,
  RotateCcw,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  ParticleAgent,
  PARTICLE_AGENT_STATES,
  type ParticleAgentState,
} from "@/components/ui/particle-agent";
import {
  confirmAiCreateClient,
  confirmAiCreateService,
} from "@/app/clinic-dashboard/(dashboard)/ai-assistant-actions";
import type { DraftAction, PaymentMethodType } from "@/lib/ai/clinic-tools";

const PAYMENT_METHOD_LABELS: Record<PaymentMethodType, string> = {
  CASH: "نقدی",
  POS: "کارتخوان",
  CARD_TO_CARD: "کارت‌به‌کارت",
  WALLET: "کیف پول",
  CREDIT: "اعتباری / اقساطی",
};

const QUICK_PROMPTS = [
  "گزارش درآمد امروز و این هفته را بده",
  "نوبت‌های امروز کلینیک را نشان بده",
  "کدام کالاهای انبار رو به اتمام هستند؟",
];

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export function AiAssistantClient({ clinicName }: { clinicName: string }) {
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [micLevel, setMicLevel] = useState(0);

  const [textInput, setTextInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draftAction, setDraftAction] = useState<DraftAction | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const levelRafRef = useRef<number>(0);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // تعیین خودکار وضعیت کاراکتر ذرات
  const agentState: ParticleAgentState = isProcessing
    ? "thinking"
    : isRecording
    ? "voice"
    : hasError
    ? "error"
    : textInput.trim().length > 0
    ? "listening"
    : "idle";

  const currentStateInfo =
    PARTICLE_AGENT_STATES.find((s) => s.id === agentState) ??
    PARTICLE_AGENT_STATES[0];

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, draftAction]);

  useEffect(() => {
    return () => {
      cancelAnimationFrame(levelRafRef.current);
      audioContextRef.current?.close().catch(() => {});
    };
  }, []);

  function stopMicMeter() {
    cancelAnimationFrame(levelRafRef.current);
    setMicLevel(0);
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
  }

  function startMicMeter(stream: MediaStream) {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      const audioCtx = new AudioCtx();
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      audioContextRef.current = audioCtx;

      const data = new Uint8Array(analyser.frequencyBinCount);
      let lastUpdate = 0;

      const update = (now: number) => {
        if (now - lastUpdate > 50) {
          analyser.getByteTimeDomainData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i++) {
            const norm = (data[i] - 128) / 128;
            sum += norm * norm;
          }
          const rms = Math.sqrt(sum / data.length);
          setMicLevel(Math.min(1, rms * 4.5));
          lastUpdate = now;
        }
        levelRafRef.current = requestAnimationFrame(update);
      };
      levelRafRef.current = requestAnimationFrame(update);
    } catch {
      // اگر مرورگر AudioContext را محدود کرده باشد، انیمیشن پیش‌فرض اجرا می‌شود
    }
  }

  function resetConversation() {
    setMessages([]);
    setDraftAction(null);
    setTextInput("");
    setHasError(false);
  }

  async function sendToAssistant(formData: FormData) {
    setIsProcessing(true);
    setHasError(false);
    setDraftAction(null);
    try {
      formData.append("history", JSON.stringify(messages.slice(-10)));

      const res = await fetch("/api/clinic-dashboard/ai-assistant", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setHasError(true);
        toast.error(data.error || "خطا در پردازش درخواست");
        return;
      }

      const nextMessages: ChatMessage[] = [...messages];
      if (data.transcript) {
        nextMessages.push({ role: "user", content: data.transcript });
      }
      if (data.reply) {
        nextMessages.push({ role: "assistant", content: data.reply });
      }
      setMessages(nextMessages);

      if (data.draftAction) {
        setDraftAction(data.draftAction);
      }
    } catch {
      setHasError(true);
      toast.error("ارتباط با سرور برقرار نشد.");
    } finally {
      setIsProcessing(false);
    }
  }

  async function startRecording() {
    try {
      setHasError(false);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : "audio/mp4";
      const recorder = new MediaRecorder(stream, { mimeType });
      chunksRef.current = [];

      startMicMeter(stream);

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        stopMicMeter();
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: mimeType });
        const ext = mimeType.includes("mp4") ? "m4a" : "webm";
        const file = new File([blob], `voice.${ext}`, { type: mimeType });
        const formData = new FormData();
        formData.append("audio", file);
        await sendToAssistant(formData);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      setHasError(true);
      toast.error("دسترسی به میکروفون داده نشد.");
    }
  }

  function stopRecording() {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  }

  async function handleTextSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!textInput.trim() || isProcessing) return;
    const formData = new FormData();
    formData.append("text", textInput.trim());
    setTextInput("");
    await sendToAssistant(formData);
  }

  async function handleQuickPrompt(prompt: string) {
    if (isProcessing || isRecording) return;
    const formData = new FormData();
    formData.append("text", prompt);
    await sendToAssistant(formData);
  }

  async function handleConfirmDraft() {
    if (!draftAction) return;
    setIsConfirming(true);
    try {
      if (draftAction.type === "CREATE_CLIENT") {
        const res = await confirmAiCreateClient(draftAction.payload);
        if (res.success) {
          toast.success(
            res.fileNumber
              ? `پرونده با شماره ${res.fileNumber} ثبت شد.`
              : "پرونده با موفقیت ثبت شد."
          );
          setDraftAction(null);
          setMessages((prev) => [
            ...prev,
            {
              role: "assistant",
              content: res.fileNumber
                ? `پرونده با شماره ${res.fileNumber} با موفقیت ثبت نهایی شد.`
                : "پرونده با موفقیت ثبت نهایی شد.",
            },
          ]);
        } else {
          toast.error(res.error || "ثبت پرونده انجام نشد.");
        }
      } else if (draftAction.type === "CREATE_SERVICE") {
        const res = await confirmAiCreateService(draftAction.payload);
        if (res.success) {
          toast.success(
            res.invoiceNumber
              ? `خدمت و فاکتور شماره ${res.invoiceNumber} با موفقیت ثبت شد.`
              : "خدمت و فاکتور با موفقیت ثبت شد."
          );
          setDraftAction(null);
          setMessages((prev) => [
            ...prev,
            {
              role: "assistant",
              content: res.invoiceNumber
                ? `خدمت و فاکتور شماره ${res.invoiceNumber} با موفقیت ثبت نهایی شد.`
                : "خدمت و فاکتور با موفقیت ثبت نهایی شد.",
            },
          ]);
        } else {
          toast.error(res.error || "ثبت خدمت انجام نشد.");
        }
      }
    } finally {
      setIsConfirming(false);
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 p-4 md:p-0" dir="rtl">
      {/* نوار عنوان صفحه */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Sparkles className="size-5" />
          </div>
          <div>
            <h1 className="text-base font-bold md:text-lg">
              دستیار هوشمند {clinicName}
            </h1>
            <p className="text-xs text-muted-foreground">
              ثبت پرونده، صدور فاکتور ترکیبی، گزارش‌گیری مالی و انبار با صدا یا متن
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={resetConversation}
          disabled={messages.length === 0 && !draftAction}
          className="gap-1.5"
        >
          <RotateCcw className="size-4" />
          <span>گفتگوی جدید</span>
        </Button>
      </div>

      {/* بدنه دو ستونه: کاراکتر ذرات + فضای گفتگو */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-12">
        {/* ستون کاراکتر هوشمند و کنترل صوت */}
        <div className="relative flex flex-col overflow-hidden rounded-2xl border bg-zinc-50 dark:bg-zinc-950 lg:col-span-5">
          <ParticleAgent
            state={agentState}
            level={isRecording ? micLevel : undefined}
            className="h-[240px] w-full sm:h-[300px] lg:h-full lg:min-h-[460px]"
          />

          {/* برچسب وضعیت فعلی */}
          <div className="pointer-events-none absolute top-3 right-3 flex items-center gap-2 rounded-full border bg-background/80 px-3 py-1 text-xs font-medium backdrop-blur-md">
            <span
              className={`size-2 rounded-full ${
                isRecording
                  ? "animate-pulse bg-rose-500"
                  : isProcessing
                  ? "animate-pulse bg-amber-500"
                  : hasError
                  ? "bg-destructive"
                  : "bg-emerald-500"
              }`}
            />
            <span>{currentStateInfo.label}</span>
          </div>

          {/* دکمه میکروفون روی استیج */}
          <div className="absolute inset-x-0 bottom-4 flex flex-col items-center gap-2 px-4">
            <Button
              type="button"
              size="lg"
              variant={isRecording ? "destructive" : "default"}
              className="size-14 rounded-full shadow-lg"
              disabled={isProcessing}
              onClick={isRecording ? stopRecording : startRecording}
            >
              {isProcessing ? (
                <Loader2 className="size-6 animate-spin" />
              ) : isRecording ? (
                <Square className="size-5" />
              ) : (
                <Mic className="size-6" />
              )}
            </Button>
            <span className="rounded-full bg-background/80 px-3 py-0.5 text-[11px] text-muted-foreground backdrop-blur-md">
              {isProcessing
                ? "در حال تبدیل صدا و پردازش..."
                : isRecording
                ? "در حال ضبط صدا... برای ارسال کلیک کنید"
                : "برای شروع فرمان صوتی کلیک کنید"}
            </span>
          </div>
        </div>

        {/* ستون گفتگو، کارت تایید و ورودی متن */}
        <div className="flex min-h-[420px] flex-col overflow-hidden rounded-2xl border bg-card lg:col-span-7">
          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            {messages.length === 0 && !draftAction && (
              <div className="flex h-full flex-col items-center justify-center gap-4 py-8 text-center">
                <p className="max-w-md text-sm text-muted-foreground">
                  فرمان صوتی خود را بگویید یا یکی از پیشنهادهای زیر را امتحان کنید:
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  {QUICK_PROMPTS.map((q) => (
                    <Button
                      key={q}
                      type="button"
                      variant="secondary"
                      size="sm"
                      className="h-auto py-1.5 text-xs"
                      onClick={() => handleQuickPrompt(q)}
                    >
                      {q}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={
                  msg.role === "user"
                    ? "ms-auto max-w-[88%] rounded-2xl rounded-tl-sm border bg-muted/50 px-4 py-2.5 text-sm"
                    : "me-auto max-w-[92%] rounded-2xl rounded-tr-sm border border-primary/20 bg-primary/5 px-4 py-2.5 text-sm whitespace-pre-line"
                }
              >
                <div
                  className={
                    msg.role === "user"
                      ? "mb-1 text-[11px] font-medium text-muted-foreground"
                      : "mb-1 text-[11px] font-semibold text-primary"
                  }
                >
                  {msg.role === "user" ? "شما" : "دستیار هوشمند"}
                </div>
                <p>{msg.content}</p>
              </div>
            ))}

            {draftAction && draftAction.type === "CREATE_CLIENT" && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/5 p-4">
                <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
                  <CheckCircle2 className="size-4 text-amber-600" />
                  <span>{draftAction.title}</span>
                </div>
                <p className="mb-3 text-xs text-muted-foreground">
                  {draftAction.summary}
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <Field>
                    <FieldLabel>نام کامل</FieldLabel>
                    <Input
                      value={draftAction.payload.fullName}
                      onChange={(e) =>
                        setDraftAction({
                          ...draftAction,
                          payload: {
                            ...draftAction.payload,
                            fullName: e.target.value,
                          },
                        })
                      }
                    />
                  </Field>
                  <Field>
                    <FieldLabel>شماره موبایل</FieldLabel>
                    <Input
                      dir="ltr"
                      value={draftAction.payload.phone}
                      onChange={(e) =>
                        setDraftAction({
                          ...draftAction,
                          payload: {
                            ...draftAction.payload,
                            phone: e.target.value,
                          },
                        })
                      }
                    />
                  </Field>
                </div>
                <Button
                  type="button"
                  className="mt-3 w-full"
                  disabled={isConfirming}
                  onClick={handleConfirmDraft}
                >
                  {isConfirming && <Loader2 className="size-4 animate-spin" />}
                  تایید و ثبت نهایی پرونده
                </Button>
              </div>
            )}

            {draftAction && draftAction.type === "CREATE_SERVICE" && (
              <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/5 p-4">
                <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
                  <CheckCircle2 className="size-4 text-emerald-600" />
                  <span>{draftAction.title}</span>
                </div>
                <div className="space-y-1.5 text-xs">
                  <div>
                    <span className="text-muted-foreground">مراجع: </span>
                    <span className="font-medium">
                      {draftAction.payload.clientName}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">خدمت: </span>
                    <span className="font-medium">
                      {draftAction.payload.subServiceTitle}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">مبلغ پایه خدمت: </span>
                    <span className="font-medium">
                      {draftAction.payload.finalPrice.toLocaleString("fa-IR")} تومان
                    </span>
                  </div>
                  {draftAction.payload.discountAmount > 0 && (
                    <div className="text-rose-600">
                      <span>تخفیف: </span>
                      <span>
                        -{draftAction.payload.discountAmount.toLocaleString("fa-IR")} تومان
                      </span>
                    </div>
                  )}
                  {draftAction.payload.extraChargeAmount > 0 && (
                    <div>
                      <span className="text-muted-foreground">اضافه‌دریافتی: </span>
                      <span>
                        +{draftAction.payload.extraChargeAmount.toLocaleString("fa-IR")} تومان
                      </span>
                    </div>
                  )}
                  {draftAction.payload.depositAmount > 0 && (
                    <div className="text-blue-600">
                      <span>بیعانه (شارژ کیف پول): </span>
                      <span>
                        +{draftAction.payload.depositAmount.toLocaleString("fa-IR")} تومان
                      </span>
                    </div>
                  )}
                  {draftAction.payload.creditFeeTotal > 0 && (
                    <div className="text-amber-700 dark:text-amber-400">
                      <span>کارمزد سرویس اعتباری (سهم مراجع): </span>
                      <span>
                        +{draftAction.payload.creditFeeTotal.toLocaleString("fa-IR")} تومان
                      </span>
                    </div>
                  )}
                  <div className="border-t pt-1.5 font-semibold">
                    <span>جمع کل فاکتور: </span>
                    <span>
                      {draftAction.payload.invoiceFinalTotal.toLocaleString("fa-IR")} تومان
                    </span>
                  </div>
                </div>

                {draftAction.payload.payments.length > 0 && (
                  <div className="mt-3 space-y-2 rounded-lg border bg-background/80 p-3">
                    <div className="text-xs font-semibold">جزئیات پرداخت‌ها:</div>
                    {draftAction.payload.payments.map((p, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="flex flex-col">
                          <span className="font-medium">
                            {PAYMENT_METHOD_LABELS[p.paymentMethod]}
                          </span>
                          {(p.terminalName || p.creditProviderTitle) && (
                            <span className="text-[11px] text-muted-foreground">
                              {p.terminalName || p.creditProviderTitle}
                              {p.creditClientFee
                                ? ` (+${p.creditClientFee.toLocaleString("fa-IR")} کارمزد)`
                                : ""}
                            </span>
                          )}
                        </div>
                        <span className="font-medium" dir="ltr">
                          {(p.creditTotalCharge ?? p.amount).toLocaleString("fa-IR")} ت
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <Button
                  type="button"
                  className="mt-3 w-full"
                  disabled={isConfirming}
                  onClick={handleConfirmDraft}
                >
                  {isConfirming && <Loader2 className="size-4 animate-spin" />}
                  تایید و ثبت نهایی خدمت و فاکتور
                </Button>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* نوار ارسال متن */}
          <form
            onSubmit={handleTextSubmit}
            className="flex flex-col gap-2 border-t bg-muted/20 p-3 sm:flex-row"
          >
            <Input
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder="فرمان خود را بنویسید یا دکمه میکروفون را بزنید..."
              disabled={isProcessing}
            />
            <Button
              type="submit"
              className="w-full gap-1.5 sm:w-auto"
              disabled={isProcessing || !textInput.trim()}
            >
              <Send className="size-4" />
              <span>ارسال</span>
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
