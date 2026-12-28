"use client";

import { useRef, useState } from "react";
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
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogPanel,
  ResponsiveDialogTitle,
  ResponsiveDialogDesktopOnly,
} from "@/components/ui/responsive-dialog";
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

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export function VoiceAssistantTrigger() {
  const [open, setOpen] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);

  const [textInput, setTextInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draftAction, setDraftAction] = useState<DraftAction | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  function resetConversation() {
    setMessages([]);
    setDraftAction(null);
    setTextInput("");
  }

  async function sendToAssistant(formData: FormData) {
    setIsProcessing(true);
    setDraftAction(null);
    try {
      // ارسال تاریخچه مکالمه برای حفظ حافظه در پاسخ‌های چندمرحله‌ای
      formData.append("history", JSON.stringify(messages.slice(-10)));

      const res = await fetch("/api/clinic-dashboard/ai-assistant", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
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
      toast.error("ارتباط با سرور برقرار نشد.");
    } finally {
      setIsProcessing(false);
    }
  }

  async function startRecording() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : "audio/mp4";
      const recorder = new MediaRecorder(stream, { mimeType });
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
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
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        className="gap-1.5"
      >
        <Sparkles className="size-4 text-primary" />
        <span className="hidden sm:inline">دستیار هوشمند</span>
      </Button>

      <ResponsiveDialog open={open} onOpenChange={setOpen} drawerPosition="bottom">
        <ResponsiveDialogContent>
          <ResponsiveDialogHeader>
            <div className="flex items-center justify-between gap-2">
              <ResponsiveDialogTitle>دستیار صوتی کلینیک</ResponsiveDialogTitle>
              {messages.length > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={resetConversation}
                  className="h-7 gap-1 text-xs text-muted-foreground"
                >
                  <RotateCcw className="size-3.5" />
                  <span>گفتگوی جدید</span>
                </Button>
              )}
            </div>
            <ResponsiveDialogDescription>
              فرمان صوتی یا متنی خود را بگویید (مثلا: «برای پویان خیراندیش بوتاکس ثبت کن ۵۰۰ نقد، ۱۰۰ کارتخوان ملت و بقیه اسنپ‌پی»)
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>

          <ResponsiveDialogPanel className="no-scrollbar max-h-[70vh] overflow-y-auto">
            <FieldGroup className="gap-4">
              <div className="flex flex-col items-center gap-3 rounded-xl border bg-muted/30 p-4">
                <Button
                  type="button"
                  size="lg"
                  variant={isRecording ? "destructive" : "default"}
                  className="size-16 rounded-full"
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
                <p className="text-xs text-muted-foreground">
                  {isProcessing
                    ? "در حال تبدیل صدا و پردازش..."
                    : isRecording
                    ? "در حال ضبط... برای پایان دوباره کلیک کنید"
                    : "برای شروع ضبط صدا کلیک کنید"}
                </p>
              </div>

              <form
                onSubmit={handleTextSubmit}
                className="flex flex-col gap-2 sm:flex-row"
              >
                <Input
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  placeholder="یا دستور را اینجا تایپ کنید..."
                  disabled={isProcessing}
                />
                <Button
                  type="submit"
                  className="w-full sm:w-auto"
                  disabled={isProcessing || !textInput.trim()}
                >
                  <Send className="size-4" />
                  <span>ارسال</span>
                </Button>
              </form>

              {messages.length > 0 && (
                <div className="space-y-2.5">
                  {messages.map((msg, idx) => (
                    <div
                      key={idx}
                      className={
                        msg.role === "user"
                          ? "rounded-lg border bg-background p-3 text-sm"
                          : "rounded-lg border border-primary/20 bg-primary/5 p-3 text-sm whitespace-pre-line"
                      }
                    >
                      <div
                        className={
                          msg.role === "user"
                            ? "mb-1 text-xs font-medium text-muted-foreground"
                            : "mb-1 text-xs font-semibold text-primary"
                        }
                      >
                        {msg.role === "user" ? "شما:" : "دستیار:"}
                      </div>
                      <p>{msg.content}</p>
                    </div>
                  ))}
                </div>
              )}

              {draftAction && draftAction.type === "CREATE_CLIENT" && (
                <div className="rounded-xl border border-amber-500/40 bg-amber-500/5 p-4">
                  <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
                    <CheckCircle2 className="size-4 text-amber-600" />
                    <span>{draftAction.title}</span>
                  </div>
                  <p className="mb-3 text-xs text-muted-foreground">
                    {draftAction.summary}
                  </p>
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
                  <Field className="mt-2">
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
                      <div className="text-amber-700">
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
                      <div className="text-xs font-semibold">
                        جزئیات پرداخت‌ها:
                      </div>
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
            </FieldGroup>
          </ResponsiveDialogPanel>

          <ResponsiveDialogFooter>
            <ResponsiveDialogDesktopOnly>
              <Button variant="outline" onClick={() => setOpen(false)}>
                بستن
              </Button>
            </ResponsiveDialogDesktopOnly>
          </ResponsiveDialogFooter>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </>
  );
}
