"use client"
import Link from "next/link"
import { useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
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
  Plus,
  Package,
  ArrowDownLeft,
  ArrowUpRight,
  AlertTriangle,
  Trash2,
  Wallet,
  Cpu,
  Check,
  Clock,
  SlidersHorizontal,
} from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Field, FieldLabel } from "@/components/ui/field"
import { DatePicker } from "@/components/ui/date-picker"
import { PriceInput } from "@/components/ui/price-input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogDesktopOnly,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogPanel,
  ResponsiveDialogTitle,
  ResponsiveDialogTrigger,
} from "@/components/ui/responsive-dialog"
import {
  ParticleAgent,
  PARTICLE_AGENT_STATES,
  type ParticleAgentState,
} from "@/components/ui/particle-agent"
import { formatDate } from "@/lib/localization/persian-date"
import {
  confirmAiCreateClient,
  confirmAiCreateService,
  confirmAiUpsertProduct,
  confirmAiStockIn,
  confirmAiStockOut,
  updateClinicAiModelsAction,
  getClinicAiWalletBalanceAction,
  confirmAiUpsertServiceCatalog,
  confirmAiCancelAppointment,
  confirmAiUpsertAppointment,
} from "@/app/clinic-dashboard/(dashboard)/ai-assistant-actions"
import type {
  DraftAction,
  DraftServiceLineItem,
  PaymentMethodType,
} from "@/lib/ai/clinic-tools"
import {
  AiDomainSelectorBar,
  type AiDomainCatalogClient,
} from "@/components/clinic-dashboard/ai-assistant/ai-domain-selector-bar"
import {
  AiAppointmentDraftCard,
  AiCancelAppointmentDraftCard,
} from "@/components/clinic-dashboard/ai-assistant/ai-appointment-draft-cards";
import { AiServiceCatalogDraftCard } from "@/components/clinic-dashboard/ai-assistant/ai-service-catalog-draft-card";
import type { AiDomainKey, ClinicAiConfig } from "@/lib/ai/domain-packs"

export interface ClinicAiModelOption {
  id: string
  title: string
  kind: "LLM" | "STT"
  pricingUnit: "PER_1M_TOKENS" | "PER_MINUTE"
  description: string | null
  isDefault: boolean
  isSelected: boolean
  // تعرفه نهایی کلینیک به تومان (بدون نمایش نرخ دلار، کمیسیون یا سود پلتفرم)
  inputPriceToman: number
  cachedInputPriceToman: number
  outputPriceToman: number
  sampleCostToman: number
}

export interface AiAssistantClientProps {
  clinicName: string
  initialWalletBalance: number
  llmModels: ClinicAiModelOption[]
  sttModels: ClinicAiModelOption[]
  initialSelectedLlmModelId: string
  initialSelectedSttModelId: string
  canPersistModelPreference: boolean
  aiConfig: ClinicAiConfig
  domainCatalog: AiDomainCatalogClient
  configError?: string | null
}

interface MessageUsageSummary {
  totalChargedToman: number
  llm: {
    modelId: string
    modelTitle: string
    promptTokens: number
    cachedPromptTokens: number
    uncachedPromptTokens: number
    completionTokens: number
    totalTokens: number
    steps: number
    chargedAmountToman: number
  } | null
  stt: {
    modelId: string
    modelTitle: string
    pricingUnit?: "PER_1M_TOKENS" | "PER_MINUTE"
    audioSeconds: number
    promptTokens: number
    uncachedPromptTokens?: number
    cachedPromptTokens: number
    completionTokens: number
    totalTokens?: number
    chargedAmountToman: number
  } | null
}

interface ChatMessage {
  role: "user" | "assistant"
  content: string
  usage?: MessageUsageSummary | null
  activeDomains?: AiDomainKey[]
}

const PAYMENT_METHOD_LABELS: Record<PaymentMethodType, string> = {
  CASH: "نقدی",
  POS: "کارتخوان",
  CARD_TO_CARD: "کارت‌به‌کارت",
  WALLET: "کیف پول",
  CREDIT: "اعتباری / اقساطی",
}

const QUICK_PROMPTS: Array<{ text: string; domains: AiDomainKey[] }> = [
  { text: "گزارش درآمد امروز و این هفته را بده", domains: ["REPORTS"] },
  {
    text: "کدام کالاهای انبار تمام یا رو به اتمام هستند؟",
    domains: ["INVENTORY"],
  },
  {
    text: "گزارش هزینه مصرفی و سود فروش کالاهای این ماه",
    domains: ["REPORTS"],
  },
  { text: "نوبت‌های امروز کلینیک را نشان بده", domains: ["REPORTS"] },
]

const EXPIRATION_START_MONTH = new Date(2024, 0, 1)
const EXPIRATION_END_MONTH = new Date(2040, 11, 29)
const EXPIRATION_CALENDAR_PROPS = {
  captionLayout: "dropdown" as const,
  startMonth: EXPIRATION_START_MONTH,
  endMonth: EXPIRATION_END_MONTH,
}

const TAB_TRIGGER_CLASS =
  "gap-2 text-xs rounded-lg px-4 data-[active]:bg-primary data-[active]:text-primary-foreground data-[active]:shadow-xs"

type RecordingMode = "dictate" | "command" | null

function formatToman(value: number): string {
  const safe = Number.isFinite(value) ? value : 0
  const normalized = Math.round(safe * 1_000_000) / 1_000_000
  const ceiled = Math.ceil(normalized)
  return (ceiled === 0 ? 0 : ceiled).toLocaleString("fa-IR", {
    maximumFractionDigits: 0,
  })
}

function renderFormattedText(content: string) {
  const parts = content.split(/(\*\*[^*\n]+?\*\*)/g)
  return parts.map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={index} className="font-bold text-foreground">
          {part.slice(2, -2)}
        </strong>
      )
    }
    return <span key={index}>{part}</span>
  })
}

function parseDraftDate(iso?: string): Date | null {
  if (!iso) return null
  const dateOnly = iso.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (dateOnly) {
    return new Date(
      Number(dateOnly[1]),
      Number(dateOnly[2]) - 1,
      Number(dateOnly[3]),
      12,
      0,
      0
    )
  }
  const parsed = new Date(iso)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

function toNoonSafeIso(date: Date): string {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    12,
    0,
    0
  ).toISOString()
}

function recomputeServiceDraftTotals(
  payload: Extract<DraftAction, { type: "CREATE_SERVICE" }>["payload"],
  nextServices: DraftServiceLineItem[]
): Extract<DraftAction, { type: "CREATE_SERVICE" }>["payload"] {
  const servicesSum = nextServices.reduce(
    (sum, s) => sum + Math.max(0, Math.round(Number(s.finalPrice) || 0)),
    0
  )
  const consumablesSellSum = nextServices.reduce(
    (sum, s) =>
      sum +
      s.consumables.reduce(
        (cSum, c) =>
          cSum +
          Math.round(
            Math.max(0, Number(c.quantity) || 0) *
              Math.max(0, Number(c.sellingPrice) || 0)
          ),
        0
      ),
    0
  )
  const subTotal = servicesSum + consumablesSellSum
  const baseTotalBeforeCreditFee = Math.max(
    0,
    subTotal -
      payload.discountAmount +
      payload.extraChargeAmount +
      payload.depositAmount +
      payload.taxAmount
  )
  const invoiceFinalTotal = baseTotalBeforeCreditFee + payload.creditFeeTotal
  const remaining = Math.max(0, invoiceFinalTotal - payload.paidSum)
  const excess = Math.max(0, payload.paidSum - invoiceFinalTotal)

  return {
    ...payload,
    services: nextServices,
    servicesSum,
    consumablesSellSum,
    subTotal,
    invoiceFinalTotal,
    remaining,
    validationError:
      excess > 0
        ? `مجموع پرداختی (${payload.paidSum.toLocaleString("fa-IR")} تومان) از مبلغ کل جدید فاکتور (${invoiceFinalTotal.toLocaleString("fa-IR")} تومان) بیشتر است.`
        : null,
  }
}

function ModelTariffCard({
  model,
  isSelected,
  disabled,
  onSelect,
}: {
  model: ClinicAiModelOption
  isSelected: boolean
  disabled: boolean
  onSelect: () => void
}) {
  const isPerMinute = model.pricingUnit === "PER_MINUTE"

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onSelect}
      className={`flex w-full flex-col gap-3 rounded-xl border p-4 text-right transition-colors disabled:opacity-60 ${
        isSelected
          ? "border-primary bg-primary/5 ring-1 ring-primary/25"
          : "border-border/70 bg-background hover:border-primary/40 hover:bg-muted/30"
      }`}
    >
      <div className="flex w-full items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-sm font-bold text-foreground">
              {model.title}
            </span>
            {model.isDefault && (
              <Badge variant="secondary" className="text-[10px]">
                پیش‌فرض
              </Badge>
            )}
          </div>
          {model.description && (
            <p className="text-xs text-muted-foreground">{model.description}</p>
          )}
        </div>

        <span
          className={`flex size-6 shrink-0 items-center justify-center rounded-full border ${
            isSelected
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-muted/40 text-transparent"
          }`}
        >
          <Check className="size-3.5" />
        </span>
      </div>

      {isPerMinute ? (
        <div className="grid w-full grid-cols-1 gap-2 rounded-lg border bg-muted/30 p-3 text-xs sm:grid-cols-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">تعرفه هر دقیقه صدا:</span>
            <strong className="text-foreground tabular-nums">
              {formatToman(model.inputPriceToman)} تومان
            </strong>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">برآورد هر ۱۵ ثانیه:</span>
            <strong className="text-emerald-700 tabular-nums dark:text-emerald-400">
              {formatToman(model.inputPriceToman / 4)} تومان
            </strong>
          </div>
        </div>
      ) : (
        <div className="space-y-2 rounded-lg border bg-muted/30 p-3 text-xs">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div className="flex items-center justify-between gap-2 sm:flex-col sm:items-start sm:gap-0.5">
              <span className="text-[11px] text-muted-foreground">
                ورودی عادی (هر ۱M توکن)
              </span>
              <strong className="text-foreground tabular-nums">
                {formatToman(model.inputPriceToman)} تومان
              </strong>
            </div>
            <div className="flex items-center justify-between gap-2 sm:flex-col sm:items-start sm:gap-0.5">
              <span className="text-[11px] text-muted-foreground">
                ورودی کش (هر ۱M توکن)
              </span>
              <strong className="text-sky-700 tabular-nums dark:text-sky-400">
                {formatToman(model.cachedInputPriceToman)} تومان
              </strong>
            </div>
            <div className="flex items-center justify-between gap-2 sm:flex-col sm:items-start sm:gap-0.5">
              <span className="text-[11px] text-muted-foreground">
                خروجی (هر ۱M توکن)
              </span>
              <strong className="text-foreground tabular-nums">
                {formatToman(model.outputPriceToman)} تومان
              </strong>
            </div>
          </div>

          <div className="flex items-center justify-between border-t pt-2">
            <span className="text-[11px] text-muted-foreground">
              برآورد نمونه (۱۰هزار ورودی + ۵هزار کش + ۱هزار خروجی):
            </span>
            <strong className="text-emerald-700 tabular-nums dark:text-emerald-400">
              {formatToman(model.sampleCostToman)} تومان
            </strong>
          </div>
        </div>
      )}
    </button>
  )
}

export function AiAssistantClient({
  clinicName,
  initialWalletBalance,
  llmModels,
  sttModels,
  initialSelectedLlmModelId,
  initialSelectedSttModelId,
  canPersistModelPreference,
  aiConfig,
  domainCatalog,
  configError,
}: AiAssistantClientProps) {
  const router = useRouter()
  const [recordingMode, setRecordingMode] = useState<RecordingMode>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const [isTranscribing, setIsTranscribing] = useState(false)
  const [isConfirming, setIsConfirming] = useState(false)
  const [hasError, setHasError] = useState(false)
  const [micLevel, setMicLevel] = useState(0)

  const [walletBalance, setWalletBalance] =
    useState<number>(initialWalletBalance)
  const [selectedLlmModelId, setSelectedLlmModelId] = useState<string>(
    initialSelectedLlmModelId
  )
  const [selectedSttModelId, setSelectedSttModelId] = useState<string>(
    initialSelectedSttModelId
  )
  const [modelsDialogOpen, setModelsDialogOpen] = useState(false)
  const [isSavingModels, setIsSavingModels] = useState(false)

  const [textInput, setTextInput] = useState("")
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [draftAction, setDraftAction] = useState<DraftAction | null>(null)
  const [selectedDomains, setSelectedDomains] = useState<AiDomainKey[]>(
    () => aiConfig.defaultDomains
  )
  const [previousDomains, setPreviousDomains] = useState<AiDomainKey[]>([])

  const domainShortTitleMap = useMemo(
    () => new Map(domainCatalog.packs.map((p) => [p.key, p.shortTitle])),
    [domainCatalog.packs]
  )

  function handleToggleDomain(domain: AiDomainKey) {
    setSelectedDomains((prev) =>
      prev.includes(domain)
        ? prev.filter((d) => d !== domain)
        : [...prev, domain]
    )
  }
  const [pickerEndMonth] = useState<Date>(() => new Date())

  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const recordingStartedAtRef = useRef<number>(0)
  const chunksRef = useRef<Blob[]>([])
  const audioContextRef = useRef<AudioContext | null>(null)
  const levelRafRef = useRef<number>(0)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const abortControllerRef = useRef<AbortController | null>(null)
  const balanceSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastSubmittedTextRef = useRef<string>("")
  const scrollTimersRef = useRef<
    WeakMap<HTMLElement, ReturnType<typeof setTimeout>>
  >(new WeakMap())

  useEffect(() => {
    setWalletBalance(initialWalletBalance)
  }, [initialWalletBalance])

  useEffect(() => {
    if (initialSelectedLlmModelId) {
      setSelectedLlmModelId(initialSelectedLlmModelId)
    }
  }, [initialSelectedLlmModelId])

  useEffect(() => {
    if (initialSelectedSttModelId) {
      setSelectedSttModelId(initialSelectedSttModelId)
    }
  }, [initialSelectedSttModelId])

  const activeLlmModel = useMemo(
    () =>
      llmModels.find((m) => m.id === selectedLlmModelId) ??
      llmModels[0] ??
      null,
    [llmModels, selectedLlmModelId]
  )

  const isRecording = recordingMode !== null
  const isBusy = isProcessing || isTranscribing
  const hasConversationContent = messages.length > 0 || Boolean(draftAction)
  const isWalletEmpty = walletBalance <= 0

  const agentState: ParticleAgentState = isProcessing
    ? "thinking"
    : isRecording || isTranscribing
      ? "voice"
      : hasError
        ? "error"
        : textInput.trim().length > 0
          ? "listening"
          : "idle"

  const currentStateInfo =
    PARTICLE_AGENT_STATES.find((s) => s.id === agentState) ??
    PARTICLE_AGENT_STATES[0]

  const draftBirthDateIso =
    draftAction?.type === "CREATE_CLIENT"
      ? draftAction.payload.birthDate
      : undefined

  const draftBirthDateValue = useMemo(
    () => parseDraftDate(draftBirthDateIso),
    [draftBirthDateIso]
  )

  const birthDateCalendarProps = useMemo(
    () => ({
      captionLayout: "dropdown" as const,
      startMonth: new Date(1940, 0),
      endMonth: pickerEndMonth,
    }),
    [pickerEndMonth]
  )

  const draftExpirationIso =
    draftAction?.type === "STOCK_IN"
      ? draftAction.payload.expirationDate
      : undefined

  const draftExpirationValue = useMemo(
    () => parseDraftDate(draftExpirationIso),
    [draftExpirationIso]
  )

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages, draftAction])

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort()
      if (balanceSyncTimerRef.current) {
        clearTimeout(balanceSyncTimerRef.current)
      }
      cancelAnimationFrame(levelRafRef.current)
      audioContextRef.current?.close().catch(() => {})
    }
  }, [])

  function scheduleWalletSync() {
    if (balanceSyncTimerRef.current) {
      clearTimeout(balanceSyncTimerRef.current)
    }
    balanceSyncTimerRef.current = setTimeout(async () => {
      try {
        const res = await getClinicAiWalletBalanceAction()
        if (res.success && typeof res.walletBalance === "number") {
          setWalletBalance(res.walletBalance)
        }
      } catch {
        // سکوت در خطای پس‌زمینه همگام‌سازی موجودی
      }
    }, 700)
  }

  function handleShowScrollbarOnScroll(e: React.UIEvent<HTMLElement>) {
    const el = e.currentTarget
    el.setAttribute("data-scrolling", "true")
    const prevTimer = scrollTimersRef.current.get(el)
    if (prevTimer) clearTimeout(prevTimer)
    const nextTimer = setTimeout(() => {
      el.removeAttribute("data-scrolling")
    }, 750)
    scrollTimersRef.current.set(el, nextTimer)
  }

  function stopMicMeter() {
    cancelAnimationFrame(levelRafRef.current)
    setMicLevel(0)
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {})
      audioContextRef.current = null
    }
  }

  function startMicMeter(stream: MediaStream) {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext
      const audioCtx = new AudioCtx()
      const source = audioCtx.createMediaStreamSource(stream)
      const analyser = audioCtx.createAnalyser()
      analyser.fftSize = 256
      source.connect(analyser)
      audioContextRef.current = audioCtx

      const data = new Uint8Array(analyser.frequencyBinCount)
      let lastUpdate = 0

      const update = (now: number) => {
        if (now - lastUpdate > 50) {
          analyser.getByteTimeDomainData(data)
          let sum = 0
          for (let i = 0; i < data.length; i++) {
            const norm = (data[i] - 128) / 128
            sum += norm * norm
          }
          const rms = Math.sqrt(sum / data.length)
          setMicLevel(Math.min(1, rms * 4.5))
          lastUpdate = now
        }
        levelRafRef.current = requestAnimationFrame(update)
      }
      levelRafRef.current = requestAnimationFrame(update)
    } catch {
      // fallback
    }
  }

  async function handleSelectModel(kind: "LLM" | "STT", modelId: string) {
    if (isSavingModels) return
    if (kind === "LLM" && modelId === selectedLlmModelId) return
    if (kind === "STT" && modelId === selectedSttModelId) return

    const prevId = kind === "LLM" ? selectedLlmModelId : selectedSttModelId
    if (kind === "LLM") {
      setSelectedLlmModelId(modelId)
    } else {
      setSelectedSttModelId(modelId)
    }

    if (!canPersistModelPreference) {
      toast.success(
        kind === "LLM"
          ? "مدل تحلیلی برای این گفتگو تغییر کرد."
          : "مدل صوتی برای این گفتگو تغییر کرد."
      )
      return
    }

    setIsSavingModels(true)
    try {
      const res = await updateClinicAiModelsAction(
        kind === "LLM" ? { llmModelId: modelId } : { sttModelId: modelId }
      )
      if (!res.success) {
        if (kind === "LLM") setSelectedLlmModelId(prevId)
        else setSelectedSttModelId(prevId)
        toast.error(res.error || "خطا در ذخیره مدل انتخاب‌شده.")
        return
      }
      toast.success(
        kind === "LLM"
          ? "مدل تحلیلی پیش‌فرض کلینیک ذخیره شد."
          : "مدل صوتی پیش‌فرض کلینیک ذخیره شد."
      )
      router.refresh()
    } catch {
      if (kind === "LLM") setSelectedLlmModelId(prevId)
      else setSelectedSttModelId(prevId)
      toast.error("ارتباط با سرور برقرار نشد.")
    } finally {
      setIsSavingModels(false)
    }
  }

  function handleCancelProcessing() {
    if (!abortControllerRef.current) return
    abortControllerRef.current.abort()
    abortControllerRef.current = null
    if (lastSubmittedTextRef.current) {
      const restored = lastSubmittedTextRef.current
      setTextInput((prev) => (prev.trim() ? prev : restored))
      lastSubmittedTextRef.current = ""
    }
    setIsProcessing(false)
    setIsTranscribing(false)
    setHasError(false)
    toast.info("پردازش دستیار متوقف شد.")
    scheduleWalletSync()
  }

  function resetConversation() {
    abortControllerRef.current?.abort()
    abortControllerRef.current = null
    lastSubmittedTextRef.current = ""
    setIsProcessing(false)
    setIsTranscribing(false)
    setMessages([])
    setDraftAction(null)
    setTextInput("")
    setHasError(false)
    setPreviousDomains([])
  }

  async function sendDictationOnly(file: File, durationSeconds: number) {
    abortControllerRef.current?.abort()
    const controller = new AbortController()
    abortControllerRef.current = controller

    setIsTranscribing(true)
    setHasError(false)
    try {
      const formData = new FormData()
      formData.append("audio", file)
      formData.append("mode", "transcribe_only")
      formData.append("audioDurationSeconds", String(durationSeconds))
      if (selectedSttModelId) {
        formData.append("sttModelId", selectedSttModelId)
      }

      const res = await fetch("/api/clinic-dashboard/ai-assistant", {
        method: "POST",
        body: formData,
        signal: controller.signal,
      })
      const data = await res.json()

      if (typeof data.walletBalance === "number") {
        setWalletBalance(data.walletBalance)
      }
      if (data.usedSttModelId && data.usedSttModelId !== selectedSttModelId) {
        setSelectedSttModelId(data.usedSttModelId)
      }

      if (!res.ok) {
        setHasError(true)
        toast.error(data.error || "خطا در تبدیل گفتار به متن")
        return
      }

      if (data.transcript) {
        setTextInput((prev) =>
          prev.trim() ? `${prev.trim()} ${data.transcript}` : data.transcript
        )
        textareaRef.current?.focus()

        const sttUsage = data.usage?.stt
        if (sttUsage && sttUsage.chargedAmountToman > 0) {
          const sttMetric =
            sttUsage.totalTokens && sttUsage.totalTokens > 0
              ? `${sttUsage.totalTokens.toLocaleString("fa-IR")} توکن`
              : `${sttUsage.audioSeconds.toLocaleString("fa-IR")} ثانیه`
          toast.success(
            `تبدیل گفتار به متن انجام شد (${sttMetric} • ${formatToman(sttUsage.chargedAmountToman)} تومان)`
          )
        }
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return
      }
      setHasError(true)
      toast.error("ارتباط با سرور برقرار نشد.")
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null
      }
      setIsTranscribing(false)
    }
  }

  async function sendToAssistant(
    formData: FormData,
    submittedText?: string,
    domainHint?: AiDomainKey[],
    options?: {
      historyOverride?: ChatMessage[]
      displayUserText?: string | null
    }
  ) {
    if (
      aiConfig.optimizationMode === "MANUAL" &&
      aiConfig.requireDomainSelection &&
      selectedDomains.length === 0 &&
      (!domainHint || domainHint.length === 0)
    ) {
      toast.warning(
        "لطفاً ابتدا حداقل یک بخش را از نوار بالای کادر متن انتخاب کنید."
      )
      if (submittedText) {
        setTextInput((prev) => (prev.trim() ? prev : submittedText))
      }
      return
    }

    abortControllerRef.current?.abort()
    const controller = new AbortController()
    abortControllerRef.current = controller
    lastSubmittedTextRef.current = submittedText || ""

    setIsProcessing(true)
    setHasError(false)
    setDraftAction(null)
    const baseMessages = options?.historyOverride ?? messages
    try {
      const compactHistory = baseMessages
        .slice(-aiConfig.maxHistoryMessages)
        .map(({ role, content }) => ({ role, content }))
      formData.append("history", JSON.stringify(compactHistory))

      const res = await fetch("/api/clinic-dashboard/ai-assistant", {
        method: "POST",
        body: formData,
        signal: controller.signal,
      })
      const data = await res.json()

      if (typeof data.walletBalance === "number") {
        setWalletBalance(data.walletBalance)
      }
      if (data.usedLlmModelId && data.usedLlmModelId !== selectedLlmModelId) {
        setSelectedLlmModelId(data.usedLlmModelId)
      }
      if (data.usedSttModelId && data.usedSttModelId !== selectedSttModelId) {
        setSelectedSttModelId(data.usedSttModelId)
      }

      if (!res.ok) {
        setHasError(true)
        if (submittedText) {
          setTextInput((prev) => (prev.trim() ? prev : submittedText))
        }
        toast.error(data.error || "خطا در پردازش درخواست")
        return
      }

      const returnedDomains: AiDomainKey[] = Array.isArray(data.activeDomains)
        ? data.activeDomains
        : []
      if (returnedDomains.length > 0) {
        setPreviousDomains(returnedDomains)
      }

      const nextMessages: ChatMessage[] = [...baseMessages];
      const visibleUserText =
        options && "displayUserText" in options
          ? options.displayUserText
          : data.transcript;
      if (visibleUserText) {
        nextMessages.push({ role: "user", content: visibleUserText });
      }
      if (data.reply) {
        nextMessages.push({
          role: "assistant",
          content: data.reply,
          usage: data.usage ?? null,
          activeDomains: returnedDomains,
        });
      }
      setMessages(nextMessages);

      if (data.draftAction) {
        setDraftAction(data.draftAction)
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return
      }
      setHasError(true)
      if (submittedText) {
        setTextInput((prev) => (prev.trim() ? prev : submittedText))
      }
      toast.error("ارتباط با سرور برقرار نشد.")
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null
      }
      lastSubmittedTextRef.current = ""
      setIsProcessing(false)
    }
  }

  async function startRecording(mode: "dictate" | "command") {
    if (isBusy) return
    try {
      setHasError(false)
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mimeType = MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : "audio/mp4"
      const recorder = new MediaRecorder(stream, { mimeType })
      chunksRef.current = []
      recordingStartedAtRef.current = Date.now()

      startMicMeter(stream)

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data)
      }

      recorder.onstop = async () => {
        stopMicMeter()
        stream.getTracks().forEach((t) => t.stop())
        const durationSeconds = Math.max(
          1,
          Math.round((Date.now() - recordingStartedAtRef.current) / 100) / 10
        )
        const blob = new Blob(chunksRef.current, { type: mimeType })
        const ext = mimeType.includes("mp4") ? "m4a" : "webm"
        const file = new File([blob], `voice.${ext}`, { type: mimeType })

        if (mode === "dictate") {
          await sendDictationOnly(file, durationSeconds)
        } else {
          const formData = new FormData()
          formData.append("audio", file)
          formData.append("audioDurationSeconds", String(durationSeconds))
          await sendToAssistant(formData)
        }
      }

      mediaRecorderRef.current = recorder
      recorder.start()
      setRecordingMode(mode)
    } catch {
      setHasError(true)
      toast.error("دسترسی به میکروفون داده نشد.")
    }
  }

  function stopRecording() {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop()
      setRecordingMode(null)
    }
  }

  function handleVoiceToggle(mode: "dictate" | "command") {
    if (isRecording) {
      stopRecording()
    } else {
      startRecording(mode)
    }
  }

  async function submitText() {
    if (!textInput.trim() || isBusy || isRecording) return
    const text = textInput.trim()
    const formData = new FormData()
    formData.append("text", text)
    setTextInput("")
    await sendToAssistant(formData, text)
  }

  async function handleTextSubmit(e: React.FormEvent) {
    e.preventDefault()
    await submitText()
  }

  function handleTextareaKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      submitText()
    }
  }

  async function handleQuickPrompt(item: {
    text: string
    domains: AiDomainKey[]
  }) {
    if (isBusy || isRecording) return
    const formData = new FormData()
    formData.append("text", item.text)
    await sendToAssistant(formData, item.text, item.domains)
  }

  function handleCancelDraft() {
    if (!draftAction || isConfirming) return;
    const canceledTitle = draftAction.title;
    setDraftAction(null);
    setMessages((prev) => [
      ...prev,
      {
        role: "assistant",
        content: `پیش‌نویس «${canceledTitle}» با درخواست شما لغو شد و هیچ تغییری ثبت نگردید.`,
      },
    ]);
    toast.info("عملیات لغو شد.");
  }

  async function handleConfirmDraft() {
    if (!draftAction) return
    setIsConfirming(true)
    try {
      if (draftAction.type === "CREATE_CLIENT") {
        const clientPayload = draftAction.payload;
        const res = await confirmAiCreateClient(clientPayload);
        if (res.success) {
          toast.success("پرونده مراجع با موفقیت ثبت شد.");
          const createdMsg = `پرونده «${clientPayload.fullName}»${
            clientPayload.nickname ? ` (${clientPayload.nickname})` : ""
          } با موفقیت ثبت نهایی شد.`;
          const updatedMessages: ChatMessage[] = [
            ...messages,
            { role: "assistant", content: createdMsg },
          ];
          setDraftAction(null);
          setMessages(updatedMessages);

          const followUp = clientPayload.followUpRequest?.trim();
          if (followUp) {
            setIsConfirming(false);
            const createdClientId =
              "clientId" in res && typeof res.clientId === "string"
                ? res.clientId
                : null;
            const clientRef = createdClientId
              ? `شناسه ${createdClientId}`
              : !clientPayload.noPhone && clientPayload.phone
              ? `موبایل ${clientPayload.phone}`
              : `نام «${clientPayload.fullName}»`;
            const followUpForm = new FormData();
            followUpForm.append(
              "text",
              `پرونده مراجع «${clientPayload.fullName}» (${clientRef}) تازه ثبت شد. اکنون بلافاصله بدون سوال اضافه، پیش‌نویس مرحله بعدی را برای همین مراجع آماده کن: ${followUp}`
            );
            const isAppointmentFollowUp = /نوبت|رزرو|وقت|ساعت/.test(followUp);
            await sendToAssistant(
              followUpForm,
              undefined,
              isAppointmentFollowUp ? ["APPOINTMENTS"] : ["INVOICE"],
              {
                historyOverride: updatedMessages,
                displayUserText: `ادامه خودکار: ${followUp}`,
              }
            );
            return;
          }
        } else {
          toast.error(res.error || "ثبت پرونده انجام نشد.");
        }
      } else if (draftAction.type === "CREATE_SERVICE") {
        const res = await confirmAiCreateService(draftAction.payload)
        if (res.success) {
          const srvCount = draftAction.payload.services.length
          const consCount = draftAction.payload.services.reduce(
            (sum, s) =>
              sum + s.consumables.filter((c) => c.quantity > 0).length,
            0
          )
          const successMsg = res.invoiceNumber
            ? `فاکتور شماره ${res.invoiceNumber} (${srvCount.toLocaleString("fa-IR")} خدمت${
                consCount > 0
                  ? ` و کسر ${consCount.toLocaleString("fa-IR")} قلم مصرفی از انبار`
                  : ""
              }) با موفقیت ثبت شد.`
            : "خدمت و فاکتور با موفقیت ثبت شد."
          toast.success(successMsg)
          setDraftAction(null)
          setMessages((prev) => [
            ...prev,
            { role: "assistant", content: successMsg },
          ])
        } else {
          toast.error(res.error || "ثبت خدمت انجام نشد.")
        }
      } else if (draftAction.type === "CREATE_PRODUCT") {
        const res = await confirmAiUpsertProduct(draftAction.payload)
        if (res.success) {
          const isEdit = Boolean(draftAction.payload.id)
          const msg = isEdit
            ? `کالای «${draftAction.payload.name}» با موفقیت ویرایش شد.`
            : `کالای «${draftAction.payload.name}» با موفقیت در انبار تعریف شد.`
          toast.success(msg)
          setDraftAction(null)
          setMessages((prev) => [...prev, { role: "assistant", content: msg }])
        } else {
          toast.error(res.error || "ثبت کالا انجام نشد.")
        }
      } else if (draftAction.type === "STOCK_IN") {
        const p = draftAction.payload
        const res = await confirmAiStockIn({
          clinicProductId: p.clinicProductId,
          entryMode: p.entryMode,
          quantity: p.quantity,
          purchasePrice: p.purchasePrice,
          sellingPrice: p.sellingPrice,
          expirationDate: p.expirationDate,
          exclusiveSubServiceId: p.exclusiveSubServiceId,
          exclusiveTherapistId: p.exclusiveTherapistId,
        })
        if (res.success) {
          const msg =
            res.settledQuantity && res.settledQuantity > 0
              ? `ورود کالای «${p.productName}» ثبت شد و ${res.settledQuantity.toLocaleString("fa-IR")} ${res.unit || p.unit} از کسری خدمات قبلی (${(res.settledServicesCount ?? 0).toLocaleString("fa-IR")} سرویس) به‌صورت خودکار تسویه شد.`
              : `ورود کالای «${p.productName}» به انبار با موفقیت ثبت شد.`
          toast.success(msg)
          setDraftAction(null)
          setMessages((prev) => [...prev, { role: "assistant", content: msg }])
        } else {
          toast.error(res.error || "ثبت ورود کالا انجام نشد.")
        }
      } else if (draftAction.type === "STOCK_OUT") {
        const p = draftAction.payload
        const res = await confirmAiStockOut({
          clinicProductId: p.clinicProductId,
          quantity: p.quantity,
          sellingPrice: p.sellingPrice,
          reason: p.reason,
        })
        if (res.success) {
          const msg = `خروج ${p.quantity.toLocaleString("fa-IR")} ${p.unit} از کالای «${p.productName}» با موفقیت ثبت و از موجودی انبار کسر شد.`
          toast.success(msg)
          setDraftAction(null)
          setMessages((prev) => [...prev, { role: "assistant", content: msg }])
        } else {
          toast.error(res.error || "ثبت خروج کالا انجام نشد.")
        }
      } else if (draftAction.type === "UPSERT_SERVICE_CATALOG") {
        const res = await confirmAiUpsertServiceCatalog(draftAction.payload);
        if (res.success) {
          const msg =
            res.subServicesCount > 0
              ? `خدمت «${res.serviceTitle}» همراه با ${res.subServicesCount.toLocaleString("fa-IR")} زیرسرویس با موفقیت در کاتالوگ مطب ذخیره شد.`
              : `خدمت «${res.serviceTitle}» با موفقیت در کاتالوگ مطب ذخیره شد.`;
          toast.success(msg);
          setDraftAction(null);
          setMessages((prev) => [...prev, { role: "assistant", content: msg }]);
        } else {
          toast.error(res.error || "ذخیره خدمت در کاتالوگ انجام نشد.");
        }
      } else if (draftAction.type === "CREATE_APPOINTMENT") {
        const p = draftAction.payload;
        const res = await confirmAiUpsertAppointment(p);
        if (res.success) {
          const msg = p.appointmentId
            ? `نوبت «${p.clientName}» به تاریخ ${p.dateJalali} ساعت ${p.startTime} به‌روزرسانی شد.`
            : `نوبت «${p.serviceTitle}${p.subServiceTitle ? ` - ${p.subServiceTitle}` : ""}» برای «${p.clientName}» در تاریخ ${p.dateJalali} ساعت ${p.startTime} ثبت شد.`;
          toast.success(msg);
          setDraftAction(null);
          setMessages((prev) => [...prev, { role: "assistant", content: msg }]);
        } else {
          if (res.reasons && res.reasons.length > 0) {
            setDraftAction((prev) =>
              prev?.type === "CREATE_APPOINTMENT"
                ? {
                    ...prev,
                    payload: {
                      ...prev.payload,
                      hasBlockingConflict: true,
                      canOverrideManually: Boolean(res.canOverrideManually),
                      conflictReasons: res.reasons ?? [],
                    },
                  }
                : prev
            );
          }
          toast.error(res.error || "ثبت نوبت انجام نشد.");
        }
      } else if (draftAction.type === "CANCEL_APPOINTMENT") {
        const p = draftAction.payload;
        const res = await confirmAiCancelAppointment({
          appointmentId: p.appointmentId,
          cancellationReason: p.cancellationReason,
        });
        if (res.success) {
          const msg = `نوبت «${p.serviceLabel}» برای «${p.clientName}» در تاریخ ${p.dateJalali} ساعت ${p.startTime} با موفقیت لغو شد.`;
          toast.success(msg);
          setDraftAction(null);
          setMessages((prev) => [...prev, { role: "assistant", content: msg }]);
        } else {
          toast.error(res.error || "لغو نوبت انجام نشد.");
        }
      }
    } finally {
      setIsConfirming(false)
    }
  }

  return (
    <div
      className="flex min-h-0 flex-1 flex-col gap-3 p-3 md:gap-4 md:p-0"
      dir="rtl"
    >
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

      {/* نوار عنوان صفحه، موجودی کیف پول واحد و انتخاب مدل/تعرفه */}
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
              ثبت پرونده، فاکتور چندخدمتی با مصرفی خودکار، مدیریت و گزارش انبار
              با صدا یا متن
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/clinic-dashboard/wallet"
            className={`flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium tabular-nums transition-opacity hover:opacity-85 ${
              isWalletEmpty
                ? "border-destructive/40 bg-destructive/10 text-destructive"
                : "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
            }`}
            title="مشاهده کیف پول واحد و گزارش مصرف کلینیک"
          >
            <Wallet className="size-3.5 shrink-0" />
            <span className="hidden sm:inline">کیف پول:</span>
            <strong dir="ltr">{formatToman(walletBalance)}</strong>
            <span>تومان</span>
          </Link>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              router.refresh()
              setModelsDialogOpen(true)
            }}
            className="h-8 max-w-[220px] gap-1.5 text-xs"
            title="انتخاب مدل صوتی و تحلیلی و مشاهده تعرفه به تومان"
          >
            <Cpu className="size-3.5 shrink-0 text-primary" />
            <span className="truncate">
              {activeLlmModel ? activeLlmModel.title : "مدل و تعرفه"}
            </span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={resetConversation}
            disabled={!hasConversationContent && !isBusy}
            className="h-8 gap-1.5 text-xs"
          >
            <RotateCcw className="size-3.5" />
            <span className="hidden sm:inline">گفتگوی جدید</span>
          </Button>
        </div>
      </div>

      {configError && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-800 dark:text-amber-300">
          <AlertTriangle className="size-4 shrink-0" />
          <span>{configError}</span>
        </div>
      )}

      {isWalletEmpty && (
        <div className="flex items-center gap-2 rounded-xl border border-destructive/40 bg-destructive/10 px-3.5 py-2 text-xs text-destructive">
          <AlertTriangle className="size-4 shrink-0" />
          <span>
            موجودی کیف پول واحد کلینیک به پایان رسیده است. برای ارسال درخواست
            جدید، لطفاً کیف پول کلینیک را شارژ کنید.
          </span>
        </div>
      )}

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

        <div
          className={`relative z-10 flex min-h-0 flex-1 flex-col justify-between transition-colors ${
            hasConversationContent ? "bg-background/20" : "bg-transparent"
          }`}
        >
          <div
            onScroll={handleShowScrollbarOnScroll}
            className="ai-thin-scroll flex-1 overflow-y-auto px-3 pt-12 pb-3 md:px-6"
          >
            <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col space-y-3">
              {messages.map((msg, idx) => {
                const usage = msg.usage
                const breakdownTitle =
                  usage && usage.stt && usage.llm
                    ? `صوتی: ${formatToman(usage.stt.chargedAmountToman)} تومان • تحلیلی: ${formatToman(usage.llm.chargedAmountToman)} تومان`
                    : undefined

                return (
                  <div
                    key={idx}
                    className={
                      msg.role === "user"
                        ? "ms-auto max-w-[88%] rounded-2xl rounded-tl-sm border border-border/60 bg-background/75 px-4 py-2.5 text-sm shadow-xs backdrop-blur-md md:max-w-[78%]"
                        : "me-auto max-w-[92%] rounded-2xl rounded-tr-sm border border-primary/25 bg-background/80 px-4 py-2.5 text-sm whitespace-pre-line shadow-xs backdrop-blur-md md:max-w-[82%]"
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
                    <p>
                      {msg.role === "assistant"
                        ? renderFormattedText(msg.content)
                        : msg.content}
                    </p>

                    {msg.role === "assistant" && usage && (
                      <div
                        className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 border-t border-border/50 pt-1.5 text-[10px] text-muted-foreground tabular-nums"
                        title={breakdownTitle}
                      >
                        {(usage.llm?.modelTitle || usage.stt?.modelTitle) && (
                          <span className="font-medium text-foreground/80">
                            {usage.llm?.modelTitle || usage.stt?.modelTitle}
                          </span>
                        )}
                        {msg.activeDomains && msg.activeDomains.length > 0 && (
                          <span className="rounded bg-muted px-1.5 py-0.5 text-[10px]">
                            {msg.activeDomains
                              .map((d) => domainShortTitleMap.get(d) || d)
                              .join(" + ")}
                          </span>
                        )}
                        {usage.stt &&
                          (usage.stt.totalTokens &&
                          usage.stt.totalTokens > 0 ? (
                            <span className="flex items-center gap-0.5">
                              <Mic className="size-2.5" />
                              صدا:{" "}
                              {usage.stt.totalTokens.toLocaleString(
                                "fa-IR"
                              )}{" "}
                              توکن
                            </span>
                          ) : usage.stt.audioSeconds > 0 ? (
                            <span className="flex items-center gap-0.5">
                              <Clock className="size-2.5" />
                              صدا:{" "}
                              {usage.stt.audioSeconds.toLocaleString(
                                "fa-IR"
                              )}{" "}
                              ثانیه
                            </span>
                          ) : null)}
                        {usage.llm && usage.llm.totalTokens > 0 && (
                          <span>
                            ورودی:{" "}
                            {usage.llm.uncachedPromptTokens.toLocaleString(
                              "fa-IR"
                            )}
                            {usage.llm.cachedPromptTokens > 0
                              ? ` • کش: ${usage.llm.cachedPromptTokens.toLocaleString("fa-IR")}`
                              : ""}{" "}
                            • خروجی:{" "}
                            {usage.llm.completionTokens.toLocaleString("fa-IR")}
                          </span>
                        )}
                        <span className="ms-auto font-semibold text-foreground">
                          هزینه: {formatToman(usage.totalChargedToman)} تومان
                        </span>
                      </div>
                    )}
                  </div>
                )
              })}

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
                          setDraftAction((prev) =>
                            prev?.type === "CREATE_CLIENT"
                              ? {
                                  ...prev,
                                  payload: {
                                    ...prev.payload,
                                    fullName: e.target.value,
                                  },
                                }
                              : prev
                          )
                        }
                      />
                    </Field>

                    <Field>
                      <FieldLabel>اسم مستعار (اختیاری)</FieldLabel>
                      <Input
                        value={draftAction.payload.nickname || ""}
                        placeholder="برای تفکیک نام‌های مشابه"
                        onChange={(e) =>
                          setDraftAction((prev) =>
                            prev?.type === "CREATE_CLIENT"
                              ? {
                                  ...prev,
                                  payload: {
                                    ...prev.payload,
                                    nickname: e.target.value || undefined,
                                  },
                                }
                              : prev
                          )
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
                            setDraftAction((prev) =>
                              prev?.type === "CREATE_CLIENT"
                                ? {
                                    ...prev,
                                    payload: {
                                      ...prev.payload,
                                      gender: "FEMALE",
                                    },
                                  }
                                : prev
                            )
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
                            setDraftAction((prev) =>
                              prev?.type === "CREATE_CLIENT"
                                ? {
                                    ...prev,
                                    payload: {
                                      ...prev.payload,
                                      gender: "MALE",
                                    },
                                  }
                                : prev
                            )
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
                          setDraftAction((prev) =>
                            prev?.type === "CREATE_CLIENT"
                              ? {
                                  ...prev,
                                  payload: {
                                    ...prev.payload,
                                    phone: e.target.value,
                                  },
                                }
                              : prev
                          )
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
                          const val = e.target.value.trim()
                          setDraftAction((prev) =>
                            prev?.type === "CREATE_CLIENT"
                              ? {
                                  ...prev,
                                  payload: {
                                    ...prev.payload,
                                    nationalId: val || undefined,
                                    noNationalId: !val,
                                  },
                                }
                              : prev
                          )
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
                            onValueChange={(nextDate) =>
                              setDraftAction((prev) =>
                                prev?.type === "CREATE_CLIENT"
                                  ? {
                                      ...prev,
                                      payload: {
                                        ...prev.payload,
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
                                    }
                                  : prev
                              )
                            }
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
                            onClick={() =>
                              setDraftAction((prev) =>
                                prev?.type === "CREATE_CLIENT"
                                  ? {
                                      ...prev,
                                      payload: {
                                        ...prev.payload,
                                        birthDate: undefined,
                                        birthDateJalali: undefined,
                                        birthDateWarning: undefined,
                                      },
                                    }
                                  : prev
                              )
                            }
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
                        setDraftAction((prev) =>
                          prev?.type === "CREATE_CLIENT"
                            ? {
                                ...prev,
                                payload: {
                                  ...prev.payload,
                                  notes: e.target.value || undefined,
                                },
                              }
                            : prev
                        )
                      }
                    />
                  </Field>

                  {draftAction.payload.followUpRequest && (
                    <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-800 dark:text-emerald-300">
                      <Sparkles className="mt-0.5 size-3.5 shrink-0" />
                      <span>
                        <strong>مرحله بعدی خودکار:</strong> پس از تایید پرونده،
                        پیش‌نویس «{draftAction.payload.followUpRequest}» بلافاصله
                        آماده می‌شود.
                      </span>
                    </div>
                  )}

                  <div className="mt-3 flex flex-col-reverse gap-2 sm:flex-row">
                    <Button
                      type="button"
                      variant="outline"
                      className="gap-1.5 sm:w-28"
                      disabled={isConfirming}
                      onClick={handleCancelDraft}
                    >
                      <X className="size-4" />
                      انصراف
                    </Button>
                    <Button
                      type="button"
                      className="flex-1 gap-1.5"
                      disabled={isConfirming}
                      onClick={handleConfirmDraft}
                    >
                      {isConfirming && (
                        <Loader2 className="size-4 animate-spin" />
                      )}
                      {draftAction.payload.followUpRequest
                        ? "تایید پرونده و ادامه به ثبت خدمت"
                        : "تایید و ثبت نهایی پرونده"}
                    </Button>
                  </div>
                </div>
              )}

              {/* کارت تایید ثبت یک یا چند خدمت + مصرفی‌های دیفالت/اضافی + پرداخت‌ها */}
              {draftAction &&
                draftAction.type === "CREATE_SERVICE" &&
                (() => {
                  const p = draftAction.payload
                  const updateServices = (
                    updater: (
                      list: DraftServiceLineItem[]
                    ) => DraftServiceLineItem[]
                  ) => {
                    setDraftAction((prev) =>
                      prev?.type === "CREATE_SERVICE"
                        ? {
                            ...prev,
                            payload: recomputeServiceDraftTotals(
                              prev.payload,
                              updater(prev.payload.services)
                            ),
                          }
                        : prev
                    )
                  }

                  return (
                    <div className="rounded-xl border border-emerald-500/40 bg-background/85 p-4 shadow-sm backdrop-blur-md">
                      <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
                        <CheckCircle2 className="size-4 text-emerald-600" />
                        <span>{draftAction.title}</span>
                      </div>

                      <div className="mb-3 text-xs">
                        <span className="text-muted-foreground">مراجع: </span>
                        <span className="font-semibold">{p.clientName}</span>
                      </div>

                      <div className="space-y-2.5">
                        {p.services.map((srv) => (
                          <div
                            key={srv.uid}
                            className="space-y-2 rounded-lg border bg-background/80 p-3 text-xs"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <div className="font-semibold">
                                  {srv.serviceTitle} — {srv.subServiceTitle}
                                </div>
                                {srv.therapistName && (
                                  <div className="text-[11px] text-muted-foreground">
                                    درمانگر: {srv.therapistName}
                                  </div>
                                )}
                              </div>
                              <span className="font-semibold tabular-nums">
                                {srv.finalPrice.toLocaleString("fa-IR")} تومان
                              </span>
                            </div>

                            {srv.consumables.length > 0 && (
                              <div className="space-y-1.5 border-t pt-2">
                                <div className="flex items-center gap-1 text-[11px] font-semibold text-muted-foreground">
                                  <Package className="size-3.5 text-primary" />
                                  <span>
                                    اقلام مصرفی (کسر خودکار از انبار):
                                  </span>
                                </div>

                                {srv.consumables.map((cons) => {
                                  const isLow =
                                    cons.availableStock < cons.quantity
                                  return (
                                    <div
                                      key={cons.uid}
                                      className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-muted/30 px-2.5 py-1.5"
                                    >
                                      <div className="min-w-0">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                          <span className="font-medium">
                                            {cons.productName}
                                          </span>
                                          <Badge
                                            variant={
                                              cons.isDefault
                                                ? "secondary"
                                                : "outline"
                                            }
                                            className="h-4 px-1.5 text-[10px]"
                                          >
                                            {cons.sourceLabel}
                                          </Badge>
                                        </div>
                                        {isLow && (
                                          <span className="mt-0.5 flex items-center gap-1 text-[10px] text-amber-600 dark:text-amber-400">
                                            <AlertTriangle className="size-3 shrink-0" />
                                            موجودی انبار:{" "}
                                            {cons.availableStock.toLocaleString(
                                              "fa-IR"
                                            )}{" "}
                                            {cons.unit} (به‌عنوان کسری ثبت
                                            می‌شود)
                                          </span>
                                        )}
                                      </div>

                                      <div className="flex items-center gap-1.5">
                                        <Input
                                          type="number"
                                          step="0.1"
                                          min="0.1"
                                          dir="ltr"
                                          title="مقدار مصرف"
                                          className="h-7 w-14 bg-background px-1.5 text-center text-xs"
                                          value={cons.quantity}
                                          onChange={(e) => {
                                            const nextQty =
                                              parseFloat(e.target.value) || 0
                                            updateServices((list) =>
                                              list.map((item) =>
                                                item.uid === srv.uid
                                                  ? {
                                                      ...item,
                                                      consumables:
                                                        item.consumables.map(
                                                          (c) =>
                                                            c.uid === cons.uid
                                                              ? {
                                                                  ...c,
                                                                  quantity:
                                                                    nextQty,
                                                                }
                                                              : c
                                                        ),
                                                    }
                                                  : item
                                              )
                                            )
                                          }}
                                        />
                                        <span className="text-[11px] text-muted-foreground">
                                          {cons.unit}
                                        </span>
                                        {cons.sellingPrice > 0 && (
                                          <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                                            ×{" "}
                                            {cons.sellingPrice.toLocaleString(
                                              "fa-IR"
                                            )}{" "}
                                            ت
                                          </span>
                                        )}
                                        <Button
                                          type="button"
                                          variant="ghost"
                                          size="icon"
                                          className="size-6 text-destructive hover:bg-destructive/10"
                                          title="حذف این مصرفی از فاکتور"
                                          onClick={() =>
                                            updateServices((list) =>
                                              list.map((item) =>
                                                item.uid === srv.uid
                                                  ? {
                                                      ...item,
                                                      consumables:
                                                        item.consumables.filter(
                                                          (c) =>
                                                            c.uid !== cons.uid
                                                        ),
                                                    }
                                                  : item
                                              )
                                            )
                                          }
                                        >
                                          <Trash2 className="size-3.5" />
                                        </Button>
                                      </div>
                                    </div>
                                  )
                                })}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>

                      <div className="mt-3 space-y-1.5 text-xs">
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">
                            جمع خدمات:
                          </span>
                          <span className="font-medium">
                            {p.servicesSum.toLocaleString("fa-IR")} تومان
                          </span>
                        </div>
                        {p.consumablesSellSum > 0 && (
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">
                              جمع فروش کالاهای مصرفی:
                            </span>
                            <span className="font-medium">
                              +{p.consumablesSellSum.toLocaleString("fa-IR")}{" "}
                              تومان
                            </span>
                          </div>
                        )}
                        {p.discountAmount > 0 && (
                          <div className="flex justify-between text-rose-600">
                            <span>تخفیف:</span>
                            <span>
                              -{p.discountAmount.toLocaleString("fa-IR")} تومان
                            </span>
                          </div>
                        )}
                        {p.extraChargeAmount > 0 && (
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">
                              اضافه‌دریافتی:
                            </span>
                            <span>
                              +{p.extraChargeAmount.toLocaleString("fa-IR")}{" "}
                              تومان
                            </span>
                          </div>
                        )}
                        {p.depositAmount > 0 && (
                          <div className="flex justify-between text-blue-600">
                            <span>بیعانه (شارژ کیف پول):</span>
                            <span>
                              +{p.depositAmount.toLocaleString("fa-IR")} تومان
                            </span>
                          </div>
                        )}
                        {p.taxAmount > 0 && (
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">
                              مالیات:
                            </span>
                            <span>
                              +{p.taxAmount.toLocaleString("fa-IR")} تومان
                            </span>
                          </div>
                        )}
                        {p.creditFeeTotal > 0 && (
                          <div className="flex justify-between text-amber-700 dark:text-amber-400">
                            <span>کارمزد سرویس اعتباری (سهم مراجع):</span>
                            <span>
                              +{p.creditFeeTotal.toLocaleString("fa-IR")} تومان
                            </span>
                          </div>
                        )}
                        <div className="flex justify-between border-t pt-1.5 font-semibold">
                          <span>جمع کل فاکتور:</span>
                          <span>
                            {p.invoiceFinalTotal.toLocaleString("fa-IR")} تومان
                          </span>
                        </div>
                        {p.remaining > 0 && (
                          <div className="flex justify-between text-amber-600">
                            <span>مانده حساب (بدهی):</span>
                            <span className="font-semibold">
                              {p.remaining.toLocaleString("fa-IR")} تومان
                            </span>
                          </div>
                        )}
                      </div>

                      {p.payments.length > 0 && (
                        <div className="mt-3 space-y-2 rounded-lg border bg-background/80 p-3">
                          <div className="text-xs font-semibold">
                            جزئیات پرداخت‌ها:
                          </div>
                          {p.payments.map((pay, idx) => (
                            <div
                              key={idx}
                              className="flex items-center justify-between gap-2 text-xs"
                            >
                              <div className="flex flex-col">
                                <span className="font-medium">
                                  {PAYMENT_METHOD_LABELS[pay.paymentMethod]}
                                </span>
                                {(pay.terminalName ||
                                  pay.creditProviderTitle) && (
                                  <span className="text-[11px] text-muted-foreground">
                                    {pay.terminalName ||
                                      pay.creditProviderTitle}
                                    {pay.creditClientFee
                                      ? ` (+${pay.creditClientFee.toLocaleString("fa-IR")} کارمزد)`
                                      : ""}
                                  </span>
                                )}
                              </div>
                              <span className="font-medium" dir="ltr">
                                {(
                                  pay.creditTotalCharge ?? pay.amount
                                ).toLocaleString("fa-IR")}{" "}
                                ت
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      {p.validationError && (
                        <div className="mt-3 flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-2.5 text-xs text-destructive">
                          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                          <span>{p.validationError}</span>
                        </div>
                      )}

                      <div className="mt-3 flex flex-col-reverse gap-2 sm:flex-row">
                        <Button
                          type="button"
                          variant="outline"
                          className="gap-1.5 sm:w-28"
                          disabled={isConfirming}
                          onClick={handleCancelDraft}
                        >
                          <X className="size-4" />
                          انصراف
                        </Button>
                        <Button
                          type="button"
                          className="flex-1 gap-1.5"
                          disabled={isConfirming || Boolean(p.validationError)}
                          onClick={handleConfirmDraft}
                        >
                          {isConfirming && (
                            <Loader2 className="size-4 animate-spin" />
                          )}
                          تایید و ثبت نهایی فاکتور و کسر مصرفی‌ها
                        </Button>
                      </div>
                    </div>
                  )
                })()}

              {/* کارت تایید تعریف / ویرایش کالای انبار */}
              {draftAction && draftAction.type === "CREATE_PRODUCT" && (
                <div className="rounded-xl border border-sky-500/40 bg-background/85 p-4 shadow-sm backdrop-blur-md">
                  <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
                    <Package className="size-4 text-sky-600" />
                    <span>{draftAction.title}</span>
                  </div>
                  <p className="mb-3 text-xs text-muted-foreground">
                    {draftAction.summary}
                  </p>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <Field>
                      <FieldLabel>نام کالا / مصرفی *</FieldLabel>
                      <Input
                        value={draftAction.payload.name}
                        onChange={(e) =>
                          setDraftAction((prev) =>
                            prev?.type === "CREATE_PRODUCT"
                              ? {
                                  ...prev,
                                  payload: {
                                    ...prev.payload,
                                    name: e.target.value,
                                  },
                                }
                              : prev
                          )
                        }
                      />
                    </Field>

                    <Field>
                      <FieldLabel>کد کالا (اختیاری)</FieldLabel>
                      <Input
                        dir="ltr"
                        value={draftAction.payload.code || ""}
                        placeholder="مثلا PRD-101"
                        onChange={(e) =>
                          setDraftAction((prev) =>
                            prev?.type === "CREATE_PRODUCT"
                              ? {
                                  ...prev,
                                  payload: {
                                    ...prev.payload,
                                    code: e.target.value || undefined,
                                  },
                                }
                              : prev
                          )
                        }
                      />
                    </Field>

                    <Field>
                      <FieldLabel>واحد مصرف در خدمت (جزء) *</FieldLabel>
                      <Input
                        value={draftAction.payload.unit}
                        placeholder="مثلا سرنگ، عدد، سی‌سی"
                        onChange={(e) =>
                          setDraftAction((prev) =>
                            prev?.type === "CREATE_PRODUCT"
                              ? {
                                  ...prev,
                                  payload: {
                                    ...prev.payload,
                                    unit: e.target.value,
                                  },
                                }
                              : prev
                          )
                        }
                      />
                    </Field>

                    <Field>
                      <FieldLabel>واحد بسته‌بندی / خرید (اختیاری)</FieldLabel>
                      <Input
                        value={draftAction.payload.packageUnit || ""}
                        placeholder="مثلا جعبه، رول، پک"
                        onChange={(e) => {
                          const pkg = e.target.value
                          setDraftAction((prev) =>
                            prev?.type === "CREATE_PRODUCT"
                              ? {
                                  ...prev,
                                  payload: {
                                    ...prev.payload,
                                    packageUnit: pkg || undefined,
                                    unitsPerPackage: pkg.trim()
                                      ? Math.max(
                                          1,
                                          prev.payload.unitsPerPackage
                                        )
                                      : 1,
                                  },
                                }
                              : prev
                          )
                        }}
                      />
                    </Field>

                    {draftAction.payload.packageUnit?.trim() && (
                      <Field>
                        <FieldLabel>
                          تعداد «{draftAction.payload.unit || "واحد مصرف"}» در
                          هر «{draftAction.payload.packageUnit}»
                        </FieldLabel>
                        <Input
                          type="number"
                          min="1"
                          step="any"
                          dir="ltr"
                          value={draftAction.payload.unitsPerPackage}
                          onChange={(e) =>
                            setDraftAction((prev) =>
                              prev?.type === "CREATE_PRODUCT"
                                ? {
                                    ...prev,
                                    payload: {
                                      ...prev.payload,
                                      unitsPerPackage:
                                        Number(e.target.value) || 1,
                                    },
                                  }
                                : prev
                            )
                          }
                        />
                      </Field>
                    )}

                    <Field>
                      <FieldLabel>
                        نقطه هشدار اتمام ({draftAction.payload.unit || "واحد"})
                      </FieldLabel>
                      <Input
                        type="number"
                        min="0"
                        step="any"
                        dir="ltr"
                        value={draftAction.payload.alertThreshold}
                        onChange={(e) =>
                          setDraftAction((prev) =>
                            prev?.type === "CREATE_PRODUCT"
                              ? {
                                  ...prev,
                                  payload: {
                                    ...prev.payload,
                                    alertThreshold: Math.max(
                                      0,
                                      Number(e.target.value) || 0
                                    ),
                                  },
                                }
                              : prev
                          )
                        }
                      />
                    </Field>
                  </div>

                  <div className="mt-3 flex flex-col-reverse gap-2 sm:flex-row">
                    <Button
                      type="button"
                      variant="outline"
                      className="gap-1.5 sm:w-28"
                      disabled={isConfirming}
                      onClick={handleCancelDraft}
                    >
                      <X className="size-4" />
                      انصراف
                    </Button>
                    <Button
                      type="button"
                      className="flex-1 gap-1.5"
                      disabled={
                        isConfirming ||
                        !draftAction.payload.name.trim() ||
                        !draftAction.payload.unit.trim()
                      }
                      onClick={handleConfirmDraft}
                    >
                      {isConfirming && (
                        <Loader2 className="size-4 animate-spin" />
                      )}
                      {draftAction.payload.id
                        ? "تایید و ذخیره تغییرات کالا"
                        : "تایید و ثبت کالا در انبار"}
                    </Button>
                  </div>
                </div>
              )}

              {/* کارت تایید ورود / شارژ کالا به انبار */}
              {draftAction &&
                draftAction.type === "STOCK_IN" &&
                (() => {
                  const p = draftAction.payload
                  const hasPkg = Boolean(p.packageUnit && p.unitsPerPackage > 1)
                  const modeLabel =
                    hasPkg && p.entryMode === "PACKAGE" ? p.packageUnit : p.unit
                  const totalUnitsPreview =
                    hasPkg && p.entryMode === "PACKAGE"
                      ? Math.round(p.quantity * p.unitsPerPackage * 1000) / 1000
                      : p.quantity
                  const totalBatchPurchase = Math.round(
                    p.quantity * p.purchasePrice
                  )

                  return (
                    <div className="rounded-xl border border-blue-500/40 bg-background/85 p-4 shadow-sm backdrop-blur-md">
                      <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
                        <ArrowDownLeft className="size-4 text-blue-600" />
                        <span>{draftAction.title}</span>
                      </div>
                      <p className="mb-3 text-xs text-muted-foreground">
                        {draftAction.summary}
                      </p>

                      {p.unsettledDeficit > 0 && (
                        <div className="mb-3 flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-2.5 text-xs text-amber-800 dark:text-amber-300">
                          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />
                          <span>
                            این کالا دارای{" "}
                            <strong>
                              {p.unsettledDeficit.toLocaleString("fa-IR")}{" "}
                              {p.unit}
                            </strong>{" "}
                            کسری ثبت‌شده از خدمات قبلی است که پس از تایید،
                            به‌صورت خودکار از این بچ کسر و تسویه می‌شود.
                          </span>
                        </div>
                      )}

                      {hasPkg && (
                        <div className="mb-3 grid grid-cols-2 gap-2 rounded-xl border bg-muted/20 p-1.5">
                          <Button
                            type="button"
                            size="sm"
                            variant={
                              p.entryMode === "PACKAGE" ? "default" : "ghost"
                            }
                            onClick={() =>
                              setDraftAction((prev) =>
                                prev?.type === "STOCK_IN"
                                  ? {
                                      ...prev,
                                      payload: {
                                        ...prev.payload,
                                        entryMode: "PACKAGE",
                                      },
                                    }
                                  : prev
                              )
                            }
                          >
                            بر اساس {p.packageUnit}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant={
                              p.entryMode === "UNIT" ? "default" : "ghost"
                            }
                            onClick={() =>
                              setDraftAction((prev) =>
                                prev?.type === "STOCK_IN"
                                  ? {
                                      ...prev,
                                      payload: {
                                        ...prev.payload,
                                        entryMode: "UNIT",
                                      },
                                    }
                                  : prev
                              )
                            }
                          >
                            بر اساس {p.unit}
                          </Button>
                        </div>
                      )}

                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <Field>
                          <FieldLabel>تعداد ({modeLabel}) *</FieldLabel>
                          <Input
                            type="number"
                            min="0.1"
                            step="any"
                            dir="ltr"
                            value={p.quantity}
                            onChange={(e) =>
                              setDraftAction((prev) =>
                                prev?.type === "STOCK_IN"
                                  ? {
                                      ...prev,
                                      payload: {
                                        ...prev.payload,
                                        quantity: Number(e.target.value) || 0,
                                      },
                                    }
                                  : prev
                              )
                            }
                          />
                          {hasPkg && p.entryMode === "PACKAGE" && (
                            <p className="mt-1 text-[11px] text-primary">
                              معادل {totalUnitsPreview.toLocaleString("fa-IR")}{" "}
                              {p.unit} ثبت می‌شود.
                            </p>
                          )}
                        </Field>

                        <Field>
                          <FieldLabel>تاریخ انقضا (شمسی)</FieldLabel>
                          <div className="flex items-center gap-2">
                            <div className="min-w-0 flex-1">
                              <DatePicker
                                calendarType="shamsi"
                                value={draftExpirationValue}
                                onValueChange={(nextDate) =>
                                  setDraftAction((prev) =>
                                    prev?.type === "STOCK_IN"
                                      ? {
                                          ...prev,
                                          payload: {
                                            ...prev.payload,
                                            expirationDate: nextDate
                                              ? toNoonSafeIso(nextDate)
                                              : undefined,
                                            expirationDateJalali: nextDate
                                              ? formatDate(
                                                  nextDate,
                                                  "yyyy/MM/dd",
                                                  {
                                                    calendarType: "shamsi",
                                                    digits: "en",
                                                  }
                                                )
                                              : undefined,
                                            expirationDateWarning: undefined,
                                          },
                                        }
                                      : prev
                                  )
                                }
                                placeholder="انتخاب تاریخ انقضا"
                                className="w-full"
                                calendarProps={EXPIRATION_CALENDAR_PROPS}
                              />
                            </div>
                            {draftExpirationValue && (
                              <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                className="size-9 shrink-0 text-muted-foreground hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
                                onClick={() =>
                                  setDraftAction((prev) =>
                                    prev?.type === "STOCK_IN"
                                      ? {
                                          ...prev,
                                          payload: {
                                            ...prev.payload,
                                            expirationDate: undefined,
                                            expirationDateJalali: undefined,
                                            expirationDateWarning: undefined,
                                          },
                                        }
                                      : prev
                                  )
                                }
                                title="پاک کردن تاریخ انقضا"
                              >
                                <X className="size-4" />
                              </Button>
                            )}
                          </div>
                          {p.expirationDateWarning && (
                            <p className="mt-1 text-[11px] font-medium text-amber-700 dark:text-amber-400">
                              {p.expirationDateWarning}
                            </p>
                          )}
                        </Field>

                        <Field>
                          <FieldLabel>
                            قیمت خرید هر {modeLabel} (تومان) *
                          </FieldLabel>
                          <PriceInput
                            locale="fa-IR"
                            min={0}
                            value={p.purchasePrice}
                            onValueChange={(val) =>
                              setDraftAction((prev) =>
                                prev?.type === "STOCK_IN"
                                  ? {
                                      ...prev,
                                      payload: {
                                        ...prev.payload,
                                        purchasePrice: Number(val) || 0,
                                        purchasePriceMissing: false,
                                      },
                                    }
                                  : prev
                              )
                            }
                          />
                          {p.purchasePriceMissing ? (
                            <p className="mt-1 text-[11px] text-amber-700 dark:text-amber-400">
                              قیمت خرید اعلام نشده؛ در صورت نیاز مقدار را وارد
                              کنید.
                            </p>
                          ) : totalBatchPurchase > 0 ? (
                            <p className="mt-1 text-[11px] text-muted-foreground">
                              جمع کل خرید:{" "}
                              {totalBatchPurchase.toLocaleString("fa-IR")} تومان
                            </p>
                          ) : null}
                        </Field>

                        <Field>
                          <FieldLabel>
                            قیمت فروش هر {modeLabel} (اختیاری - تومان)
                          </FieldLabel>
                          <PriceInput
                            locale="fa-IR"
                            min={0}
                            value={p.sellingPrice ?? null}
                            placeholder="فقط برای فروش مستقیم"
                            onValueChange={(val) =>
                              setDraftAction((prev) =>
                                prev?.type === "STOCK_IN"
                                  ? {
                                      ...prev,
                                      payload: {
                                        ...prev.payload,
                                        sellingPrice:
                                          val && val > 0 ? val : undefined,
                                      },
                                    }
                                  : prev
                              )
                            }
                          />
                        </Field>
                      </div>

                      {(p.exclusiveSubServiceLabel ||
                        p.exclusiveTherapistName) && (
                        <div className="mt-2.5 flex flex-wrap gap-2 text-xs">
                          {p.exclusiveSubServiceLabel && (
                            <span className="rounded-md border bg-muted/40 px-2.5 py-1">
                              اختصاصی زیرسرویس: {p.exclusiveSubServiceLabel}
                            </span>
                          )}
                          {p.exclusiveTherapistName && (
                            <span className="rounded-md border bg-muted/40 px-2.5 py-1">
                              اختصاصی درمانگر: {p.exclusiveTherapistName}
                            </span>
                          )}
                        </div>
                      )}

                      <div className="mt-3 flex flex-col-reverse gap-2 sm:flex-row">
                        <Button
                          type="button"
                          variant="outline"
                          className="gap-1.5 sm:w-28"
                          disabled={isConfirming}
                          onClick={handleCancelDraft}
                        >
                          <X className="size-4" />
                          انصراف
                        </Button>
                        <Button
                          type="button"
                          className="flex-1 gap-1.5"
                          disabled={isConfirming || p.quantity <= 0}
                          onClick={handleConfirmDraft}
                        >
                          {isConfirming && (
                            <Loader2 className="size-4 animate-spin" />
                          )}
                          تایید و ثبت ورود کالا به انبار
                        </Button>
                      </div>
                    </div>
                  )
                })()}

              {/* کارت تایید خروج / کسر دستی کالا از انبار */}
              {draftAction &&
                draftAction.type === "STOCK_OUT" &&
                (() => {
                  const p = draftAction.payload
                  const invalidQty =
                    p.quantity <= 0 || p.quantity > p.availableStock
                  const estTotalCost = Math.round(
                    p.estimatedUnitCost * p.quantity
                  )
                  const estRevenue =
                    p.sellingPrice && p.sellingPrice > 0
                      ? Math.round(p.sellingPrice * p.quantity)
                      : 0

                  return (
                    <div className="rounded-xl border border-rose-500/40 bg-background/85 p-4 shadow-sm backdrop-blur-md">
                      <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
                        <ArrowUpRight className="size-4 text-rose-600" />
                        <span>{draftAction.title}</span>
                      </div>
                      <p className="mb-2 text-xs text-muted-foreground">
                        {draftAction.summary}
                      </p>
                      {p.conversionNote && (
                        <p className="mb-3 text-[11px] text-primary">
                          تبدیل واحد: {p.conversionNote}
                        </p>
                      )}

                      {p.quantity > p.availableStock && (
                        <div className="mb-3 flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-2.5 text-xs text-destructive">
                          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                          <span>
                            موجودی انبار کافی نیست (موجودی فعلی:{" "}
                            {p.availableStock.toLocaleString("fa-IR")} {p.unit}
                            ). مقدار خروجی را اصلاح کنید.
                          </span>
                        </div>
                      )}

                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <Field>
                          <FieldLabel>مقدار خروجی ({p.unit}) *</FieldLabel>
                          <Input
                            type="number"
                            min="0.1"
                            step="any"
                            dir="ltr"
                            value={p.quantity}
                            onChange={(e) =>
                              setDraftAction((prev) =>
                                prev?.type === "STOCK_OUT"
                                  ? {
                                      ...prev,
                                      payload: {
                                        ...prev.payload,
                                        quantity: Number(e.target.value) || 0,
                                      },
                                    }
                                  : prev
                              )
                            }
                          />
                        </Field>

                        <Field>
                          <FieldLabel>
                            قیمت فروش هر {p.unit} (فقط فروش مستقیم - تومان)
                          </FieldLabel>
                          <PriceInput
                            locale="fa-IR"
                            min={0}
                            value={p.sellingPrice ?? null}
                            placeholder="خالی = مصرف / ضایعات"
                            onValueChange={(val) =>
                              setDraftAction((prev) =>
                                prev?.type === "STOCK_OUT"
                                  ? {
                                      ...prev,
                                      payload: {
                                        ...prev.payload,
                                        sellingPrice:
                                          val && val > 0 ? val : undefined,
                                      },
                                    }
                                  : prev
                              )
                            }
                          />
                        </Field>
                      </div>

                      <Field className="mt-2.5">
                        <FieldLabel>علت خروج</FieldLabel>
                        <Input
                          value={p.reason}
                          placeholder="مثلا ضایعات، مصرف عمومی کلینیک، فروش مستقیم..."
                          onChange={(e) =>
                            setDraftAction((prev) =>
                              prev?.type === "STOCK_OUT"
                                ? {
                                    ...prev,
                                    payload: {
                                      ...prev.payload,
                                      reason: e.target.value,
                                    },
                                  }
                                : prev
                            )
                          }
                        />
                      </Field>

                      {(estTotalCost > 0 || estRevenue > 0) && (
                        <div className="mt-2.5 rounded-lg border bg-muted/40 px-3 py-2 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="text-muted-foreground">
                              برآورد بهای تمام‌شده (FEFO):
                            </span>
                            <span className="font-medium">
                              {estTotalCost.toLocaleString("fa-IR")} تومان
                            </span>
                          </div>
                          {estRevenue > 0 && (
                            <div className="mt-1 flex items-center justify-between text-emerald-600 dark:text-emerald-400">
                              <span>برآورد فروش / سود:</span>
                              <span className="font-semibold">
                                {estRevenue.toLocaleString("fa-IR")} /{" "}
                                {(estRevenue - estTotalCost).toLocaleString(
                                  "fa-IR"
                                )}{" "}
                                تومان
                              </span>
                            </div>
                          )}
                        </div>
                      )}

                      <div className="mt-3 flex flex-col-reverse gap-2 sm:flex-row">
                        <Button
                          type="button"
                          variant="outline"
                          className="gap-1.5 sm:w-28"
                          disabled={isConfirming}
                          onClick={handleCancelDraft}
                        >
                          <X className="size-4" />
                          انصراف
                        </Button>
                        <Button
                          type="button"
                          variant="destructive"
                          className="flex-1 gap-1.5"
                          disabled={isConfirming || invalidQty}
                          onClick={handleConfirmDraft}
                        >
                          {isConfirming && (
                            <Loader2 className="size-4 animate-spin" />
                          )}
                          تایید و کسر از موجودی انبار
                        </Button>
                      </div>
                    </div>
                  )
                })()}
              {/* کارت تایید تعریف / ویرایش خدمات و زیرسرویس‌های مطب */}
              {draftAction && draftAction.type === "UPSERT_SERVICE_CATALOG" && (
                <AiServiceCatalogDraftCard
                  title={draftAction.title}
                  summary={draftAction.summary}
                  payload={draftAction.payload}
                  isConfirming={isConfirming}
                  onChange={(nextPayload) =>
                    setDraftAction((prev) =>
                      prev?.type === "UPSERT_SERVICE_CATALOG"
                        ? { ...prev, payload: nextPayload }
                        : prev
                    )
                  }
                  onConfirm={handleConfirmDraft}
                  onCancel={handleCancelDraft}
                />
              )}
              {/* کارت تایید ثبت / جابه‌جایی نوبت */}
              {draftAction && draftAction.type === "CREATE_APPOINTMENT" && (
                <AiAppointmentDraftCard
                  title={draftAction.title}
                  summary={draftAction.summary}
                  payload={draftAction.payload}
                  isConfirming={isConfirming}
                  onChange={(nextPayload) =>
                    setDraftAction((prev) =>
                      prev?.type === "CREATE_APPOINTMENT"
                        ? { ...prev, payload: nextPayload }
                        : prev
                    )
                  }
                  onConfirm={handleConfirmDraft}
                  onCancel={handleCancelDraft}
                />
              )}

              {/* کارت تایید لغو نوبت */}
              {draftAction && draftAction.type === "CANCEL_APPOINTMENT" && (
                <AiCancelAppointmentDraftCard
                  title={draftAction.title}
                  summary={draftAction.summary}
                  payload={draftAction.payload}
                  isConfirming={isConfirming}
                  onChange={(nextPayload) =>
                    setDraftAction((prev) =>
                      prev?.type === "CANCEL_APPOINTMENT"
                        ? { ...prev, payload: nextPayload }
                        : prev
                    )
                  }
                  onConfirm={handleConfirmDraft}
                  onCancel={handleCancelDraft}
                />
              )}

              <div ref={messagesEndRef} />
            </div>
          </div>

          <form
            onSubmit={handleTextSubmit}
            className="px-3 pt-1 pb-3 md:px-6 md:pb-4"
          >
            <div className="mx-auto w-full max-w-3xl rounded-2xl border bg-background/80 shadow-sm backdrop-blur-md transition-colors focus-within:border-primary/50">
              <AiDomainSelectorBar
                config={aiConfig}
                catalog={domainCatalog}
                selectedDomains={selectedDomains}
                onToggleDomain={handleToggleDomain}
                onClearDomains={() => setSelectedDomains([])}
                disabled={isBusy || isRecording}
                canManageSettings={canPersistModelPreference}
              />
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

              <div className="flex items-center justify-between gap-2 px-2.5 pt-1 pb-2.5">
                <div className="flex items-center gap-1.5">
                  {/* دکمه + برای دستورهای آماده */}
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      render={
                        <Button
                          type="button"
                          size="icon"
                          variant="outline"
                          disabled={isBusy || isRecording}
                          title="دستورهای آماده"
                          aria-label="دستورهای آماده"
                          className="size-8 shrink-0 rounded-xl"
                        />
                      }
                    >
                      <Plus className="size-4" />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                      align="start"
                      dir="rtl"
                      className="w-72 sm:w-80"
                    >
                      <div className="px-2 py-1.5 text-[11px] font-semibold text-muted-foreground">
                        دستورهای آماده کلینیک
                      </div>
                      {QUICK_PROMPTS.map((q) => (
                        <DropdownMenuItem
                          key={q.text}
                          onClick={() => handleQuickPrompt(q)}
                          className="cursor-pointer gap-2 py-2 text-xs leading-relaxed"
                        >
                          <Sparkles className="size-3.5 shrink-0 text-primary" />
                          <span>{q.text}</span>
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>

                  <Button
                    type="button"
                    size="sm"
                    variant={
                      recordingMode === "dictate" ? "destructive" : "ghost"
                    }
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
                    <span className="hidden sm:inline">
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
                      {recordingMode === "command"
                        ? "ارسال صدا"
                        : "فرمان مستقیم"}
                    </span>
                  </Button>
                </div>

                {isBusy ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    onClick={handleCancelProcessing}
                    className="h-8 gap-1.5 rounded-xl px-3 text-xs"
                  >
                    <Square className="size-3 fill-current" />
                    <span>توقف</span>
                  </Button>
                ) : (
                  <Button
                    type="submit"
                    size="sm"
                    disabled={isRecording || !textInput.trim()}
                    className="h-8 gap-1.5 rounded-xl px-3 text-xs"
                  >
                    <Send className="size-3.5" />
                    <span>ارسال</span>
                  </Button>
                )}
              </div>
            </div>
          </form>
        </div>
      </div>

      {/* مودال انتخاب مدل‌های فعال و مشاهده تعرفه تومانی */}
      <ResponsiveDialog
        open={modelsDialogOpen}
        onOpenChange={setModelsDialogOpen}
        drawerPosition="bottom"
      >
        <ResponsiveDialogTrigger
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
        />
        <ResponsiveDialogContent className="sm:max-w-2xl" dir="rtl">
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle className="flex items-center gap-2">
              <Cpu className="size-4 text-primary" />
              انتخاب مدل و مشاهده تعرفه (تومان)
            </ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              فقط مدل‌های فعال‌شده توسط مدیریت نمایش داده می‌شوند. هزینه‌ها بر
              اساس مصرف واقعی محاسبه و به تومان از کیف پول واحد کلینیک کسر
              می‌گردند.
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>

          <ResponsiveDialogPanel className="no-scrollbar max-h-[68vh] overflow-y-auto pt-2">
            <div className="space-y-4 px-5 pb-2">
              <Tabs defaultValue="llm" dir="rtl" className="w-full space-y-3">
                <TabsList className="w-full justify-start rounded-xl border border-border/60 bg-muted/70 p-1 [&_[data-slot=tabs-indicator]]:hidden">
                  <TabsTrigger
                    value="llm"
                    className={`flex-1 ${TAB_TRIGGER_CLASS}`}
                  >
                    <Sparkles className="size-3.5" />
                    مدل‌های تحلیلی ({llmModels.length.toLocaleString("fa-IR")})
                  </TabsTrigger>
                  <TabsTrigger
                    value="stt"
                    className={`flex-1 ${TAB_TRIGGER_CLASS}`}
                  >
                    <Mic className="size-3.5" />
                    مدل‌های صوتی ({sttModels.length.toLocaleString("fa-IR")})
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="llm" className="space-y-2.5">
                  {llmModels.length === 0 ? (
                    <div className="rounded-xl border border-dashed py-8 text-center text-xs text-muted-foreground">
                      مدل تحلیلی فعالی در پنل مدیریت تعریف نشده است.
                    </div>
                  ) : (
                    llmModels.map((model) => (
                      <ModelTariffCard
                        key={model.id}
                        model={model}
                        isSelected={model.id === selectedLlmModelId}
                        disabled={isSavingModels}
                        onSelect={() => handleSelectModel("LLM", model.id)}
                      />
                    ))
                  )}
                </TabsContent>

                <TabsContent value="stt" className="space-y-2.5">
                  {sttModels.length === 0 ? (
                    <div className="rounded-xl border border-dashed py-8 text-center text-xs text-muted-foreground">
                      مدل صوتی فعالی در پنل مدیریت تعریف نشده است.
                    </div>
                  ) : (
                    sttModels.map((model) => (
                      <ModelTariffCard
                        key={model.id}
                        model={model}
                        isSelected={model.id === selectedSttModelId}
                        disabled={isSavingModels}
                        onSelect={() => handleSelectModel("STT", model.id)}
                      />
                    ))
                  )}
                </TabsContent>
              </Tabs>

              <p className="rounded-lg border bg-muted/30 px-3 py-2 text-[11px] text-muted-foreground">
                {canPersistModelPreference && (
                  <Button
                    nativeButton={false}
                    variant="outline"
                    size="icon"
                    className="size-8"
                    title="تنظیمات دستیار هوشمند و بهینه‌سازی توکن"
                    render={
                      <Link href="/clinic-dashboard/settings/ai-assistant" />
                    }
                  >
                    <SlidersHorizontal className="size-3.5" />
                  </Button>
                )}
              </p>
            </div>
          </ResponsiveDialogPanel>

          <ResponsiveDialogFooter className="gap-2">
            <ResponsiveDialogDesktopOnly>
              <Button
                type="button"
                variant="outline"
                disabled={isSavingModels}
                onClick={() => setModelsDialogOpen(false)}
              >
                بستن
              </Button>
            </ResponsiveDialogDesktopOnly>
            <Button
              type="button"
              disabled={isSavingModels}
              onClick={() => setModelsDialogOpen(false)}
              className="gap-1.5 sm:hidden"
            >
              تایید
            </Button>
          </ResponsiveDialogFooter>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </div>
  )
}
