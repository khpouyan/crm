"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Mic,
  AudioLines,
  Square,
  Send,
  Loader2,
  CheckCircle2,
  Sparkles,
  RotateCcw,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/field";
import { DatePicker } from "@/components/ui/date-picker";
import {
  ParticleAgent,
  PARTICLE_AGENT_STATES,
  type ParticleAgentState,
} from "@/components/ui/particle-agent";
import { formatDate } from "@/lib/localization/persian-date";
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

type RecordingMode = "dictate" | "command" | null;

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

function parseDraftBirthDate(iso?: string): Date | null {
  if (!iso) return null;
  const dateOnly = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (dateOnly) {
    return new Date(
      Number(dateOnly[1]),
      Number(dateOnly[2]) - 1,
      Number(dateOnly[3]),
      12,
      0,
      0
    );
  }
  const parsed = new Date(iso);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function toNoonSafeIso(date: Date): string {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    12,
    0,
    0
  ).toISOString();
}

export function AiAssistantClient({ clinicName }: { clinicName: string }) {
  const [recordingMode, setRecordingMode] = useState<RecordingMode>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [micLevel, setMicLevel] = useState(0);

  const [textInput, setTextInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draftAction, setDraftAction] = useState<DraftAction | null>(null);
  const [pickerEndMonth] = useState<Date>(() => new Date());

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const levelRafRef = useRef<number>(0);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const scrollTimersRef = useRef<
    WeakMap<HTMLElement, ReturnType<typeof setTimeout>>
  >(new WeakMap());

  const isRecording = recordingMode !== null;
  const isBusy = isProcessing || isTranscribing;

  const agentState: ParticleAgentState = isProcessing
    ? "thinking"
    : isRecording || isTranscribing
    ? "voice"
    : hasError
    ? "error"
    : textInput.trim().length > 0
    ? "listening"
    : "idle";

  const currentStateInfo =
    PARTICLE_AGENT_STATES.find((s) => s.id === agentState) ??
    PARTICLE_AGENT_STATES[0];

  const draftBirthDateIso =
    draftAction?.type === "CREATE_CLIENT"
      ? draftAction.payload.birthDate
      : undefined;

  const draftBirthDateValue = useMemo(
    () => parseDraftBirthDate(draftBirthDateIso),
    [draftBirthDateIso]
  );

  const birthDateCalendarProps = useMemo(
    () => ({
      captionLayout: "dropdown" as const,
      startMonth: new Date(1940, 0),
      endMonth: pickerEndMonth,
    }),
    [pickerEndMonth]
  );

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, draftAction]);

  useEffect(() => {
    return () => {
      cancelAnimationFrame(levelRafRef.current);
      audioContextRef.current?.close().catch(() => {});
    };
  }, []);

  function handleShowScrollbarOnScroll(e: React.UIEvent<HTMLElement>) {
    const el = e.currentTarget;
    el.setAttribute("data-scrolling", "true");
    const prevTimer = scrollTimersRef.current.get(el);
    if (prevTimer) clearTimeout(prevTimer);
    const nextTimer = setTimeout(() => {
      el.removeAttribute("data-scrolling");
    }, 750);
    scrollTimersRef.current.set(el, nextTimer);
  }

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
      // fallback
    }
  }

  function resetConversation() {
    setMessages([]);
    setDraftAction(null);
    setTextInput("");
    setHasError(false);
  }

  async function sendDictationOnly(file: File) {
    setIsTranscribing(true);
    setHasError(false);
    try {
      const formData = new FormData();
      formData.append("audio", file);
      formData.append("mode", "transcribe_only");

      const res = await fetch("/api/clinic-dashboard/ai-assistant", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setHasError(true);
        toast.error(data.error || "خطا در تبدیل گفتار به متن");
        return;
      }

      if (data.transcript) {
        setTextInput((prev) =>
          prev.trim() ? `${prev.trim()} ${data.transcript}` : data.transcript
        );
        textareaRef.current?.focus();
      }
    } catch {
      setHasError(true);
      toast.error("ارتباط با سرور برقرار نشد.");
    } finally {
      setIsTranscribing(false);
    }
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

  async function startRecording(mode: "dictate" | "command") {
    if (isBusy) return;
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

        if (mode === "dictate") {
          await sendDictationOnly(file);
        } else {
          const formData = new FormData();
          formData.append("audio", file);
          await sendToAssistant(formData);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecordingMode(mode);
    } catch {
      setHasError(true);
      toast.error("دسترسی به میکروفون داده نشد.");
    }
  }

  function stopRecording() {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setRecordingMode(null);
    }
  }

  function handleVoiceToggle(mode: "dictate" | "command") {
    if (isRecording) {
      stopRecording();
    } else {
      startRecording(mode);
    }
  }

  async function submitText() {
    if (!textInput.trim() || isBusy || isRecording) return;
    const formData = new FormData();
    formData.append("text", textInput.trim());
    setTextInput("");
    await sendToAssistant(formData);
  }

  async function handleTextSubmit(e: React.FormEvent) {
    e.preventDefault();
    await submitText();
  }

  function handleTextareaKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submitText();
    }
  }

  async function handleQuickPrompt(prompt: string) {
    if (isBusy || isRecording) return;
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
          toast.success("پرونده مراجع با موفقیت ثبت شد.");
          setDraftAction(null);
          setMessages((prev) => [
            ...prev,
            {
              role: "assistant",
              content: `پرونده «${draftAction.payload.fullName}» با موفقیت ثبت نهایی شد.`,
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
    <div className="flex min-h-0 flex-1 flex-col gap-3 p-3 md:gap-4 md:p-0" dir="rtl">
      <style>{`
        .ai-thin-scroll {
          scrollbar-width: thin;
          scrollbar-color: transparent transparent;
        }
        .ai-thin-scroll[data-scrolling="true"] {
          scrollbar-color: color-mix(in oklab, var(--muted-foreground) 35%, transparent) transparent;
        }
        .ai-thin-scroll::-webkit-scrollbar {
          width: 3px;
          height: 3px;
        }
        .ai-thin-scroll::-webkit-scrollbar-track {
          background: transparent;
        }
        .ai-thin-scroll::-webkit-scrollbar-thumb {
          background-color: transparent;
          border-radius: 9999px;
          transition: background-color 0.25s ease;
        }
        .ai-thin-scroll[data-scrolling="true"]::-webkit-scrollbar-thumb {
          background-color: color-mix(in oklab, var(--muted-foreground) 35%, transparent);
        }
      `}</style>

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

      {/* بدنه اصلی: کاراکتر ذرات در پس‌زمینه و فضای چت شیشه‌ای روی آن */}
      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border">
        <div className="absolute inset-0 z-0 overflow-hidden bg-zinc-50 dark:bg-zinc-950">
          <ParticleAgent
            state={agentState}
            level={isRecording ? micLevel : undefined}
            className="h-full w-full"
          />

          <div className="pointer-events-none absolute top-3 right-3 flex items-center gap-2 rounded-full border bg-background/75 px-3 py-1 text-xs font-medium backdrop-blur-md">
            <span
              className={`size-2 rounded-full ${
                isRecording
                  ? "animate-pulse bg-rose-500"
                  : isBusy
                  ? "animate-pulse bg-amber-500"
                  : hasError
                  ? "bg-destructive"
                  : "bg-emerald-500"
              }`}
            />
            <span>
              {recordingMode === "dictate"
                ? "در حال تایپ صوتی..."
                : recordingMode === "command"
                ? "در حال دریافت فرمان صوتی..."
                : isTranscribing
                ? "در حال تبدیل به متن..."
                : currentStateInfo.label}
            </span>
          </div>
        </div>

        <div className="relative z-10 flex min-h-0 flex-1 flex-col justify-between bg-background/20">
          <div
            onScroll={handleShowScrollbarOnScroll}
            className="ai-thin-scroll flex-1 overflow-y-auto px-3 pt-12 pb-3 md:px-6"
          >
            <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col space-y-3">
              {messages.length === 0 && !draftAction && (
                <div className="mt-auto flex flex-col items-center justify-end gap-3 pb-4 text-center">
                  <p className="max-w-md rounded-xl border bg-background/70 px-3.5 py-1.5 text-xs text-muted-foreground backdrop-blur-md md:text-sm">
                    فرمان صوتی خود را بگویید یا یکی از پیشنهادهای زیر را امتحان کنید:
                  </p>
                  <div className="flex flex-wrap justify-center gap-2">
                    {QUICK_PROMPTS.map((q) => (
                      <Button
                        key={q}
                        type="button"
                        variant="secondary"
                        size="sm"
                        className="h-auto border bg-background/75 py-1.5 text-xs backdrop-blur-md hover:bg-background/90"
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
                      ? "ms-auto max-w-[88%] rounded-2xl rounded-tl-sm border border-border/60 bg-background/75 px-4 py-2.5 text-sm shadow-xs backdrop-blur-md md:max-w-[78%]"
                      : "me-auto max-w-[92%] rounded-2xl rounded-tr-sm border border-primary/25 bg-background/80 px-4 py-2.5 text-sm shadow-xs backdrop-blur-md whitespace-pre-line md:max-w-[82%]"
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

              {/* کارت تایید کامل ثبت پرونده مراجع */}
              {draftAction && draftAction.type === "CREATE_CLIENT" && (
                <div className="rounded-xl border border-amber-500/40 bg-background/85 p-4 shadow-sm backdrop-blur-md">
                  <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
                    <CheckCircle2 className="size-4 text-amber-600" />
                    <span>{draftAction.title}</span>
                  </div>
                  <p className="mb-3 text-xs text-muted-foreground">
                    {draftAction.summary}
                  </p>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <Field>
                      <FieldLabel>نام و نام خانوادگی</FieldLabel>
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
                      <FieldLabel>اسم مستعار (اختیاری)</FieldLabel>
                      <Input
                        value={draftAction.payload.nickname || ""}
                        placeholder="برای تفکیک نام‌های مشابه"
                        onChange={(e) =>
                          setDraftAction({
                            ...draftAction,
                            payload: {
                              ...draftAction.payload,
                              nickname: e.target.value || undefined,
                            },
                          })
                        }
                      />
                    </Field>

                    <Field>
                      <FieldLabel>جنسیت</FieldLabel>
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant={
                            draftAction.payload.gender === "FEMALE"
                              ? "default"
                              : "outline"
                          }
                          className="flex-1"
                          onClick={() =>
                            setDraftAction({
                              ...draftAction,
                              payload: { ...draftAction.payload, gender: "FEMALE" },
                            })
                          }
                        >
                          خانم
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant={
                            draftAction.payload.gender === "MALE"
                              ? "default"
                              : "outline"
                          }
                          className="flex-1"
                          onClick={() =>
                            setDraftAction({
                              ...draftAction,
                              payload: { ...draftAction.payload, gender: "MALE" },
                            })
                          }
                        >
                          آقا
                        </Button>
                      </div>
                    </Field>

                    <Field>
                      <FieldLabel>شماره موبایل</FieldLabel>
                      <Input
                        dir="ltr"
                        disabled={draftAction.payload.noPhone}
                        value={
                          draftAction.payload.noPhone
                            ? "فاقد شماره موبایل"
                            : draftAction.payload.phone
                        }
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

                    <Field>
                      <FieldLabel>کد ملی</FieldLabel>
                      <Input
                        dir="ltr"
                        placeholder="۱۰ رقم (اختیاری)"
                        value={draftAction.payload.nationalId || ""}
                        onChange={(e) => {
                          const val = e.target.value.trim();
                          setDraftAction({
                            ...draftAction,
                            payload: {
                              ...draftAction.payload,
                              nationalId: val || undefined,
                              noNationalId: !val,
                            },
                          });
                        }}
                      />
                    </Field>

                    <Field>
                      <FieldLabel>تاریخ تولد (شمسی)</FieldLabel>
                      <div className="flex items-center gap-2">
                        <div className="min-w-0 flex-1">
                          <DatePicker
                            calendarType="shamsi"
                            value={draftBirthDateValue}
                            onValueChange={(nextDate) => {
                              if (draftAction.type !== "CREATE_CLIENT") return;
                              setDraftAction({
                                ...draftAction,
                                payload: {
                                  ...draftAction.payload,
                                  birthDate: nextDate
                                    ? toNoonSafeIso(nextDate)
                                    : undefined,
                                  birthDateJalali: nextDate
                                    ? formatDate(nextDate, "yyyy/MM/dd", {
                                        calendarType: "shamsi",
                                        digits: "en",
                                      })
                                    : undefined,
                                  birthDateWarning: undefined,
                                },
                              });
                            }}
                            placeholder="انتخاب تاریخ تولد (اختیاری)"
                            className="w-full"
                            calendarProps={birthDateCalendarProps}
                          />
                        </div>
                        {draftBirthDateValue && (
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="size-9 shrink-0 text-muted-foreground hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
                            onClick={() => {
                              if (draftAction.type !== "CREATE_CLIENT") return;
                              setDraftAction({
                                ...draftAction,
                                payload: {
                                  ...draftAction.payload,
                                  birthDate: undefined,
                                  birthDateJalali: undefined,
                                  birthDateWarning: undefined,
                                },
                              });
                            }}
                            title="پاک کردن تاریخ تولد"
                          >
                            <X className="size-4" />
                          </Button>
                        )}
                      </div>
                      {draftAction.payload.birthDateWarning && (
                        <p className="mt-1 text-[11px] font-medium text-amber-700 dark:text-amber-400">
                          {draftAction.payload.birthDateWarning}
                        </p>
                      )}
                    </Field>
                  </div>

                  {draftAction.payload.referrerLabel && (
                    <div className="mt-2.5 rounded-lg border bg-muted/40 px-3 py-1.5 text-xs">
                      <span className="text-muted-foreground">معرف: </span>
                      <span className="font-medium">
                        {draftAction.payload.referrerLabel}
                      </span>
                    </div>
                  )}

                  <Field className="mt-2.5">
                    <FieldLabel>توضیحات</FieldLabel>
                    <Input
                      value={draftAction.payload.notes || ""}
                      placeholder="یادداشت پرونده..."
                      onChange={(e) =>
                        setDraftAction({
                          ...draftAction,
                          payload: {
                            ...draftAction.payload,
                            notes: e.target.value || undefined,
                          },
                        })
                      }
                    />
                  </Field>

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

              {/* کارت تایید ثبت خدمت و فاکتور */}
              {draftAction && draftAction.type === "CREATE_SERVICE" && (
                <div className="rounded-xl border border-emerald-500/40 bg-background/85 p-4 shadow-sm backdrop-blur-md">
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
          </div>

          <form onSubmit={handleTextSubmit} className="px-3 pb-3 pt-1 md:px-6 md:pb-4">
            <div className="mx-auto w-full max-w-3xl rounded-2xl border bg-background/80 shadow-sm backdrop-blur-md transition-colors focus-within:border-primary/50">
              <textarea
                ref={textareaRef}
                rows={2}
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                onKeyDown={handleTextareaKeyDown}
                onScroll={handleShowScrollbarOnScroll}
                placeholder="فرمان خود را بنویسید، با میکروفون تایپ صوتی کنید یا دستور صوتی مستقیم بفرستید..."
                disabled={isBusy}
                className="ai-thin-scroll max-h-36 min-h-[56px] w-full resize-none bg-transparent px-3.5 pt-3 pb-1 text-sm outline-none placeholder:text-muted-foreground disabled:opacity-50"
              />

              <div className="flex items-center justify-between gap-2 px-2.5 pb-2.5 pt-1">
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant={recordingMode === "dictate" ? "destructive" : "ghost"}
                    disabled={isBusy || recordingMode === "command"}
                    onClick={() => handleVoiceToggle("dictate")}
                    title="تبدیل گفتار به متن برای ویرایش قبل از ارسال"
                    className="h-8 gap-1.5 rounded-xl px-2.5 text-xs"
                  >
                    {isTranscribing ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : recordingMode === "dictate" ? (
                      <Square className="size-3.5" />
                    ) : (
                      <Mic className="size-4" />
                    )}
                    <span>
                      {recordingMode === "dictate" ? "پایان ضبط" : "تایپ صوتی"}
                    </span>
                  </Button>

                  <Button
                    type="button"
                    size="sm"
                    variant={
                      recordingMode === "command" ? "destructive" : "secondary"
                    }
                    disabled={isBusy || recordingMode === "dictate"}
                    onClick={() => handleVoiceToggle("command")}
                    title="ارسال مستقیم صدا به هوش مصنوعی برای پردازش فوری"
                    className="h-8 gap-1.5 rounded-xl px-2.5 text-xs"
                  >
                    {recordingMode === "command" ? (
                      <Square className="size-3.5" />
                    ) : (
                      <AudioLines className="size-4 text-primary" />
                    )}
                    <span>
                      {recordingMode === "command" ? "ارسال صدا" : "فرمان مستقیم"}
                    </span>
                  </Button>
                </div>

                <Button
                  type="submit"
                  size="sm"
                  disabled={isBusy || isRecording || !textInput.trim()}
                  className="h-8 gap-1.5 rounded-xl px-3 text-xs"
                >
                  {isProcessing ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Send className="size-3.5" />
                  )}
                  <span>ارسال</span>
                </Button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
