// app/admin-dashboard/(dashboard)/plans/page.tsx
"use client";

import * as React from "react";
import { Plus, Pencil, Layers } from "lucide-react";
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
import { getPlansPageDataAction, upsertPlanAction } from "./actions";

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

export default function AdminPlansPage() {
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);

  const [plans, setPlans] = React.useState<PlanItem[]>([]);
  const [modules, setModules] = React.useState<ModuleItem[]>([]);

  const [editingPlanId, setEditingPlanId] = React.useState<string | null>(null);
  const [planName, setPlanName] = React.useState("");
  const [planDescription, setPlanDescription] = React.useState("");
  const [durationDays, setDurationDays] = React.useState("30");
  const [price, setPrice] = React.useState("0");
  const [maxStaff, setMaxStaff] = React.useState("5");
  const [planActive, setPlanActive] = React.useState(true);
  const [selectedModuleIds, setSelectedModuleIds] = React.useState<string[]>([]);

  const loadData = React.useCallback(async () => {
    setLoading(true);
    try {
      const data = await getPlansPageDataAction();
      setPlans(data.plans);
      setModules(data.modules);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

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

  return (
    <div className="space-y-6 max-w-5xl mx-auto w-full" dir="rtl">
      <div>
        <h1 className="text-xl font-bold text-foreground">
          مدیریت پلن‌های سیستم
        </h1>
        <p className="text-xs text-muted-foreground mt-1">
          ساخت و ویرایش پلن‌ها، تعیین مدت اعتبار، قیمت، سقف پرسنل و ماژول‌های متصل به هر پلن
        </p>
      </div>

      <Card className="border-border/60 shadow-xs">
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
                ماژول‌های متصل به این پلن
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 rounded-xl border border-border/60 p-3.5 bg-muted/20">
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
