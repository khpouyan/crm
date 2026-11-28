// app/admin-dashboard/(dashboard)/plans/page.tsx
"use client";

import * as React from "react";
import {
  Plus,
  Pencil,
  Puzzle,
  Layers,
  CheckCircle2,
  CreditCard,
  Users,
} from "lucide-react";
import { toastManager } from "@/components/ui/toast";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import {
  getPlansPageDataAction,
  upsertPlanAction,
  updateClinicStaffLimitAction,
  createPlatformModuleAction,
  confirmClinicPlanPaymentAction,
} from "./actions";

interface PlanItem {
  id: string;
  name: string;
  description: string;
  durationDays: number;
  price: number;
  maxStaff: number;
  isActive: boolean;
  moduleIds: string[];
  activeClinicsCount: number;
}

interface ModuleItem {
  id: string;
  key: string;
  title: string;
  description: string;
  routePrefix: string;
  isActive: boolean;
}

interface ClinicOption {
  id: string;
  name: string;
  activePlanId: string | null;
  planExpiresAt: string | null;
  maxStaffOverride: number | null;
  effectiveMaxStaff: number;
  currentStaffCount: number;
}

export default function AdminPlansPage() {
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);

  const [plans, setPlans] = React.useState<PlanItem[]>([]);
  const [modules, setModules] = React.useState<ModuleItem[]>([]);
  const [clinics, setClinics] = React.useState<ClinicOption[]>([]);

  // فرم ساخت / ویرایش پلن
  const [editingPlanId, setEditingPlanId] = React.useState<string | null>(null);
  const [planName, setPlanName] = React.useState("");
  const [planDescription, setPlanDescription] = React.useState("");
  const [durationDays, setDurationDays] = React.useState("30");
  const [price, setPrice] = React.useState("0");
  const [maxStaff, setMaxStaff] = React.useState("5");
  const [planActive, setPlanActive] = React.useState(true);
  const [selectedModuleIds, setSelectedModuleIds] = React.useState<string[]>([]);

  // تنظیم تعداد پرسنل مجاز برای یک کلینیک خاص
  const [staffClinicId, setStaffClinicId] = React.useState("");
  const [clinicStaffLimitInput, setClinicStaffLimitInput] = React.useState("5");

  // فرم ثبت ماژول جدید برای آینده
  const [newModKey, setNewModKey] = React.useState("");
  const [newModTitle, setNewModTitle] = React.useState("");
  const [newModRoute, setNewModRoute] = React.useState("");

  // تایید پرداخت پلن برای کلینیک
  const [selectedClinicId, setSelectedClinicId] = React.useState("");
  const [selectedPayPlanId, setSelectedPayPlanId] = React.useState("");
  const [paymentRef, setPaymentRef] = React.useState("");

  const loadData = React.useCallback(async () => {
    setLoading(true);
    try {
      const data = await getPlansPageDataAction();
      setPlans(data.plans);
      setModules(data.modules);
      setClinics(data.clinics);

      if (!selectedClinicId && data.clinics[0]) {
        setSelectedClinicId(data.clinics[0].id);
      }
      if (!staffClinicId && data.clinics[0]) {
        setStaffClinicId(data.clinics[0].id);
        setClinicStaffLimitInput(String(data.clinics[0].effectiveMaxStaff));
      }
      if (!selectedPayPlanId && data.plans[0]) {
        setSelectedPayPlanId(data.plans[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedClinicId, staffClinicId, selectedPayPlanId]);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  function handleSelectStaffClinic(nextId: string) {
    setStaffClinicId(nextId);
    const found = clinics.find((c) => c.id === nextId);
    if (found) {
      setClinicStaffLimitInput(String(found.effectiveMaxStaff));
    }
  }

  function startEditPlan(plan: PlanItem) {
    setEditingPlanId(plan.id);
    setPlanName(plan.name);
    setPlanDescription(plan.description);
    setDurationDays(String(plan.durationDays));
    setPrice(String(plan.price));
    setMaxStaff(String(plan.maxStaff));
    setPlanActive(plan.isActive);
    setSelectedModuleIds(plan.moduleIds);
  }

  function resetPlanForm() {
    setEditingPlanId(null);
    setPlanName("");
    setPlanDescription("");
    setDurationDays("30");
    setPrice("0");
    setMaxStaff("5");
    setPlanActive(true);
    setSelectedModuleIds([]);
  }

  function toggleModuleSelection(moduleId: string) {
    setSelectedModuleIds((prev) =>
      prev.includes(moduleId)
        ? prev.filter((id) => id !== moduleId)
        : [...prev, moduleId]
    );
  }

  async function handleSavePlan(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const res = await upsertPlanAction({
        id: editingPlanId || undefined,
        name: planName,
        description: planDescription,
        durationDays: Number(durationDays) || 30,
        price: Number(price) || 0,
        maxStaff: Number(maxStaff) || 5,
        isActive: planActive,
        moduleIds: selectedModuleIds,
      });

      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا در ذخیره پلن",
          description: res.error,
        });
        return;
      }

      toastManager.add({
        type: "success",
        title: "پلن ذخیره شد",
        description: "مشخصات پلن، سقف پرسنل و ماژول‌های متصل به‌روزرسانی شدند.",
      });
      resetPlanForm();
      await loadData();
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveClinicStaffLimit(e: React.FormEvent) {
    e.preventDefault();
    if (saving || !staffClinicId) return;
    setSaving(true);
    try {
      const res = await updateClinicStaffLimitAction({
        clinicId: staffClinicId,
        maxStaffOverride: Math.max(0, Number(clinicStaffLimitInput) || 0),
      });
      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا در ذخیره سقف پرسنل",
          description: res.error,
        });
        return;
      }
      toastManager.add({
        type: "success",
        title: "سقف پرسنل کلینیک ثبت شد",
        description: "تعداد پرسنل مجاز این مرکز به‌روزرسانی شد.",
      });
      await loadData();
    } finally {
      setSaving(false);
    }
  }

  async function handleAddNewModule(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const res = await createPlatformModuleAction({
        key: newModKey,
        title: newModTitle,
        routePrefix: newModRoute,
      });
      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا در ثبت ماژول",
          description: res.error,
        });
        return;
      }
      toastManager.add({
        type: "success",
        title: "ماژول جدید ثبت شد",
        description: "اکنون می‌توانید این ماژول را به هر پلن متصل کنید.",
      });
      setNewModKey("");
      setNewModTitle("");
      setNewModRoute("");
      await loadData();
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmPayment(e: React.FormEvent) {
    e.preventDefault();
    if (saving || !selectedClinicId || !selectedPayPlanId) return;
    setSaving(true);
    try {
      const res = await confirmClinicPlanPaymentAction({
        clinicId: selectedClinicId,
        planId: selectedPayPlanId,
        paymentRef,
      });
      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا در فعال‌سازی پلن",
          description: res.error,
        });
        return;
      }
      toastManager.add({
        type: "success",
        title: "پرداخت تایید و دسترسی‌ها باز شد",
        description: `${res.unlockedModuleCount} ماژول پلن برای کلینیک فعال شد.`,
      });
      setPaymentRef("");
      await loadData();
    } finally {
      setSaving(false);
    }
  }

  const activeStaffClinic = clinics.find((c) => c.id === staffClinicId);

  return (
    <div className="space-y-6 max-w-7xl mx-auto w-full" dir="rtl">
      <div>
        <h1 className="text-xl font-bold text-foreground">
          مدیریت پلن‌ها، سقف پرسنل و ماژول‌های سیستم
        </h1>
        <p className="text-xs text-muted-foreground mt-1">
          ساخت و ویرایش پلن‌ها، تعیین تعداد پرسنل مجاز پلن یا یک کلینیک خاص، اتصال ماژول‌ها و فعال‌سازی دسترسی پس از پرداخت
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 border-border/60 shadow-xs">
          <CardHeader className="pb-3 border-b border-border/40 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Layers className="h-4 w-4 text-primary" />
                {editingPlanId ? "ویرایش پلن" : "ایجاد پلن جدید"}
              </CardTitle>
              <CardDescription className="text-xs">
                نام پلن، مدت (روز)، قیمت، سقف پرسنل و ماژول‌های فعال این پلن را تعیین کنید
              </CardDescription>
            </div>
            {editingPlanId && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-xs"
                onClick={resetPlanForm}
              >
                انصراف از ویرایش
              </Button>
            )}
          </CardHeader>
          <CardContent className="pt-4">
            <form onSubmit={handleSavePlan} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">نام پلن *</label>
                  <Input
                    value={planName}
                    onChange={(e) => setPlanName(e.target.value)}
                    placeholder="مثلاً: کلینیک حرفه‌ای"
                    required
                    className="text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">مدت (روز) *</label>
                  <Input
                    type="number"
                    min={1}
                    dir="ltr"
                    value={durationDays}
                    onChange={(e) => setDurationDays(e.target.value)}
                    required
                    className="text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">قیمت پلن *</label>
                  <Input
                    type="number"
                    min={0}
                    dir="ltr"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    required
                    className="text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">تعداد پرسنل مجاز *</label>
                  <Input
                    type="number"
                    min={1}
                    dir="ltr"
                    value={maxStaff}
                    onChange={(e) => setMaxStaff(e.target.value)}
                    required
                    className="text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium">توضیحات پلن</label>
                <Input
                  value={planDescription}
                  onChange={(e) => setPlanDescription(e.target.value)}
                  placeholder="توضیح کوتاه درباره امکانات پلن..."
                  className="text-xs"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-medium">
                  ماژول‌های متصل به این پلن (با پرداخت پلن باز می‌شوند)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 rounded-xl border border-border/60 p-3.5 bg-muted/20">
                  {modules.map((mod) => (
                    <label
                      key={mod.id}
                      className="flex items-start gap-2.5 text-xs cursor-pointer select-none p-1.5 rounded-lg hover:bg-background/60"
                    >
                      <Checkbox
                        checked={selectedModuleIds.includes(mod.id)}
                        onCheckedChange={() => toggleModuleSelection(mod.id)}
                      />
                      <div className="space-y-0.5">
                        <div className="font-medium">{mod.title}</div>
                        <div className="text-[11px] text-muted-foreground font-mono">
                          {mod.key}
                        </div>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <Switch checked={planActive} onCheckedChange={setPlanActive} />
                  <span>پلن فعال و قابل انتخاب باشد</span>
                </label>

                <Button
                  type="submit"
                  size="sm"
                  disabled={saving}
                  className="gap-1.5 text-xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {saving
                    ? "در حال ذخیره..."
                    : editingPlanId
                    ? "ذخیره تغییرات پلن"
                    : "ثبت پلن جدید"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card className="border-border/60 shadow-xs">
            <CardHeader className="pb-3 border-b border-border/40">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Users className="h-4 w-4 text-primary" />
                تعداد پرسنل مجاز یک کلینیک خاص
              </CardTitle>
              <CardDescription className="text-xs">
                تعیین سقف پرسنل قابل‌افزودن برای کلینیک انتخاب‌شده
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4">
              <form onSubmit={handleSaveClinicStaffLimit} className="space-y-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium">انتخاب کلینیک</label>
                  <select
                    value={staffClinicId}
                    onChange={(e) => handleSelectStaffClinic(e.target.value)}
                    className="w-full h-9 rounded-md border border-input bg-background px-3 text-xs"
                  >
                    {clinics.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.id})
                      </option>
                    ))}
                  </select>
                </div>

                {activeStaffClinic && (
                  <div className="text-[11px] text-muted-foreground rounded-lg bg-muted/40 p-2.5 flex justify-between">
                    <span>
                      پرسنل فعلی:{" "}
                      <strong className="text-foreground">
                        {activeStaffClinic.currentStaffCount.toLocaleString("fa-IR")}
                      </strong>
                    </span>
                    <span>
                      سقف فعلی:{" "}
                      <strong className="text-foreground">
                        {activeStaffClinic.effectiveMaxStaff.toLocaleString("fa-IR")}
                      </strong>
                    </span>
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-xs font-medium">
                    تعداد پرسنل مجاز این کلینیک
                  </label>
                  <Input
                    type="number"
                    min={0}
                    dir="ltr"
                    value={clinicStaffLimitInput}
                    onChange={(e) => setClinicStaffLimitInput(e.target.value)}
                    className="text-xs"
                  />
                </div>

                <Button
                  type="submit"
                  size="sm"
                  disabled={saving || !staffClinicId}
                  className="w-full text-xs"
                >
                  ذخیره تعداد پرسنل کلینیک
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="border-border/60 shadow-xs">
            <CardHeader className="pb-3 border-b border-border/40">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-primary" />
                تایید پرداخت و باز کردن دسترسی کلینیک
              </CardTitle>
              <CardDescription className="text-xs">
                پس از پرداخت پلن، ماژول‌های همان پلن روی کلینیک فعال می‌شوند
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4">
              <form onSubmit={handleConfirmPayment} className="space-y-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium">انتخاب کلینیک</label>
                  <select
                    value={selectedClinicId}
                    onChange={(e) => setSelectedClinicId(e.target.value)}
                    className="w-full h-9 rounded-md border border-input bg-background px-3 text-xs"
                  >
                    {clinics.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.id})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium">انتخاب پلن پرداخت‌شده</label>
                  <select
                    value={selectedPayPlanId}
                    onChange={(e) => setSelectedPayPlanId(e.target.value)}
                    className="w-full h-9 rounded-md border border-input bg-background px-3 text-xs"
                  >
                    {plans.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.durationDays} روز)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium">کد پیگیری پرداخت (اختیاری)</label>
                  <Input
                    value={paymentRef}
                    onChange={(e) => setPaymentRef(e.target.value)}
                    dir="ltr"
                    placeholder="TRACK-12345"
                    className="text-xs font-mono"
                  />
                </div>

                <Button
                  type="submit"
                  size="sm"
                  disabled={saving || plans.length === 0}
                  className="w-full gap-1.5 text-xs"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  تایید پرداخت و فعال‌سازی دسترسی
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="border-border/60 shadow-xs">
            <CardHeader className="pb-3 border-b border-border/40">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Puzzle className="h-4 w-4 text-primary" />
                ثبت ماژول جدید (برای آینده)
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4">
              <form onSubmit={handleAddNewModule} className="space-y-3">
                <Input
                  value={newModTitle}
                  onChange={(e) => setNewModTitle(e.target.value)}
                  placeholder="عنوان ماژول (مثلاً: دستیار اینستاگرام)"
                  required
                  className="text-xs"
                />
                <Input
                  value={newModKey}
                  onChange={(e) => setNewModKey(e.target.value)}
                  dir="ltr"
                  placeholder="کلید یکتا (مثلاً: instagram_bot)"
                  required
                  className="text-xs font-mono"
                />
                <Input
                  value={newModRoute}
                  onChange={(e) => setNewModRoute(e.target.value)}
                  dir="ltr"
                  placeholder="مسیر مرتبط (مثلاً: /clinic-dashboard/instagram)"
                  className="text-xs font-mono"
                />
                <Button
                  type="submit"
                  variant="outline"
                  size="sm"
                  disabled={saving}
                  className="w-full text-xs"
                >
                  افزودن ماژول به سیستم
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>

      <Card className="border-border/60 shadow-xs">
        <CardHeader className="pb-3 border-b border-border/40">
          <CardTitle className="text-base font-semibold">
            لیست پلن‌های ایجادشده ({plans.length.toLocaleString("fa-IR")})
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          {loading ? (
            <div className="text-xs text-muted-foreground py-6 text-center">
              در حال بارگذاری...
            </div>
          ) : plans.length === 0 ? (
            <div className="text-xs text-muted-foreground py-6 text-center">
              هنوز پلنی ساخته نشده است. از فرم بالا اولین پلن را ایجاد کنید.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {plans.map((plan) => (
                <div
                  key={plan.id}
                  className="rounded-xl border border-border/60 bg-muted/20 p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-bold text-sm">{plan.name}</h3>
                      <Badge
                        variant={plan.isActive ? "default" : "secondary"}
                        className="text-[11px]"
                      >
                        {plan.isActive ? "فعال" : "غیرفعال"}
                      </Badge>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      مدت:{" "}
                      <strong>{plan.durationDays.toLocaleString("fa-IR")}</strong> روز •
                      قیمت: <strong>{plan.price.toLocaleString("fa-IR")}</strong> •
                      سقف پرسنل:{" "}
                      <strong>{plan.maxStaff.toLocaleString("fa-IR")}</strong> نفر
                    </div>
                    <div className="text-xs text-muted-foreground">
                      تعداد ماژول متصل:{" "}
                      <strong className="text-foreground">
                        {plan.moduleIds.length.toLocaleString("fa-IR")}
                      </strong>{" "}
                      • مراکز فعال:{" "}
                      <strong className="text-foreground">
                        {plan.activeClinicsCount.toLocaleString("fa-IR")}
                      </strong>
                    </div>
                  </div>
                  <div className="flex justify-end border-t pt-2.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="text-xs h-7 gap-1"
                      onClick={() => startEditPlan(plan)}
                    >
                      <Pencil className="h-3 w-3" />
                      ویرایش پلن و ماژول‌ها
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
