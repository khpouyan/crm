// components/admin-dashboard/sms/SmsCategoryManager.tsx
"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FolderPlus,
  Plus,
  Trash2,
  Save,
  RotateCcw,
  Sparkles,
  ArrowUpLeft,
  Link2,
  Unlink,
} from "lucide-react";
import { toastManager } from "@/components/ui/toast";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
  CardFooter,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FieldGroup } from "@/components/ui/field";
import {
  assignTemplateToCategoryAction,
  deleteSmsCategoryAction,
  unassignTemplateFromCategoryAction,
  upsertSmsCategoryAction,
} from "@/app/admin-dashboard/(dashboard)/sms/categories/actions";
import {
  SITE_SMS_VARIABLES,
  type AdminSmsTemplateItem,
  type CategoryVariableButton,
  type KavenegarTokenSlot,
  type SmsMessageCategoryItem,
} from "./types";

interface SmsCategoryManagerProps {
  initialCategories: SmsMessageCategoryItem[];
  templates?: AdminSmsTemplateItem[];
}

type ButtonInsertKind = "STATIC_TEXT" | "TOKEN_TEXT" | "TOKEN_NUMERIC";

const TOKEN_SLOTS: KavenegarTokenSlot[] = [
  "token",
  "token2",
  "token3",
  "token10",
  "token20",
];

export function SmsCategoryManager({
  initialCategories,
  templates = [],
}: SmsCategoryManagerProps) {
  const router = useRouter();
  const [dismissedDefaultIds, setDismissedDefaultIds] = React.useState<
    string[]
  >([]);
  const [editingCategory, setEditingCategory] =
    React.useState<SmsMessageCategoryItem | null>(null);

  const [title, setTitle] = React.useState("");
  const [key, setKey] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [isActive, setIsActive] = React.useState(true);
  const [buttons, setButtons] = React.useState<CategoryVariableButton[]>([
    {
      id: "btn-1",
      label: "نام مراجع",
      variableKey: "clientName",
      tokenSlot: "token",
      isNumeric: false,
      isStaticText: false,
      sampleValue: "پویان خیراندیش",
    },
    {
      id: "btn-2",
      label: "نام کلینیک",
      variableKey: "clinicName",
      tokenSlot: "token2",
      isNumeric: false,
      isStaticText: true,
      sampleValue: "کلینیک آراما",
    },
  ]);

  const [buttonKind, setButtonKind] =
    React.useState<ButtonInsertKind>("STATIC_TEXT");
  const [newBtnVarKey, setNewBtnVarKey] = React.useState("clinicName");
  const [newBtnLabel, setNewBtnLabel] = React.useState("نام کلینیک");
  const [newBtnStaticValue, setNewBtnStaticValue] =
    React.useState("کلینیک آراما");
  const [newBtnSlot, setNewBtnSlot] =
    React.useState<KavenegarTokenSlot>("token2");

  const [selectedTemplateId, setSelectedTemplateId] = React.useState("");
  const [targetCategoryKey, setTargetCategoryKey] = React.useState(
    initialCategories[0]?.key || "APPOINTMENT"
  );
  const [isLinking, setIsLinking] = React.useState(false);
  const [unassigningId, setUnassigningId] = React.useState<string | null>(null);

  const [isSaving, setIsSaving] = React.useState(false);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);

  const visibleCategories = React.useMemo(
    () =>
      initialCategories.filter((cat) => !dismissedDefaultIds.includes(cat.id)),
    [initialCategories, dismissedDefaultIds]
  );

  React.useEffect(() => {
    if (visibleCategories.length > 0 && !targetCategoryKey) {
      setTargetCategoryKey(visibleCategories[0].key);
    }
  }, [visibleCategories, targetCategoryKey]);

  function resetForm() {
    setEditingCategory(null);
    setTitle("");
    setKey("");
    setDescription("");
    setIsActive(true);
    setButtons([
      {
        id: `btn-${Date.now()}-1`,
        label: "نام مراجع",
        variableKey: "clientName",
        tokenSlot: "token",
        isNumeric: false,
        isStaticText: false,
        sampleValue: "پویان خیراندیش",
      },
      {
        id: `btn-${Date.now()}-2`,
        label: "نام کلینیک",
        variableKey: "clinicName",
        tokenSlot: "token2",
        isNumeric: false,
        isStaticText: true,
        sampleValue: "کلینیک آراما",
      },
    ]);
  }

  function startEdit(cat: SmsMessageCategoryItem) {
    setEditingCategory(cat);
    setTitle(cat.title);
    setKey(cat.key);
    setDescription(cat.description || "");
    setIsActive(cat.isActive);
    setButtons(cat.buttons || []);
  }

  function handleSelectPresetVariable(varKey: string) {
    setNewBtnVarKey(varKey);
    const found = SITE_SMS_VARIABLES.find((v) => v.key === varKey);
    if (found) {
      setNewBtnLabel(found.label);
      setNewBtnStaticValue(found.sampleValue);
      if (buttonKind !== "STATIC_TEXT") {
        setButtonKind(found.isNumeric ? "TOKEN_NUMERIC" : "TOKEN_TEXT");
      }
    }
  }

  function handleAddButton() {
    const isStaticText = buttonKind === "STATIC_TEXT";
    const isNumeric = buttonKind === "TOKEN_NUMERIC";
    const cleanLabel =
      newBtnLabel.trim() ||
      (isStaticText ? newBtnStaticValue.trim() || "نام کلینیک" : "");

    if (!cleanLabel) return;

    const foundVar = SITE_SMS_VARIABLES.find((v) => v.key === newBtnVarKey);
    const resolvedVarKey =
      newBtnVarKey.trim() || (isStaticText ? "clinicName" : "customVar");
    const resolvedStaticText = isStaticText
      ? newBtnStaticValue.trim() || cleanLabel
      : foundVar?.sampleValue || "";

    setButtons((prev) => [
      ...prev,
      {
        id: `btn-${Date.now()}-${prev.length + 1}`,
        label: cleanLabel,
        variableKey: resolvedVarKey,
        tokenSlot: newBtnSlot,
        isNumeric,
        isStaticText,
        sampleValue: resolvedStaticText,
      },
    ]);

    if (isStaticText) {
      setNewBtnLabel("");
      setNewBtnStaticValue("");
    } else {
      setNewBtnLabel("");
    }
  }

  function handleRemoveButton(btnId: string) {
    setButtons((prev) => prev.filter((b) => b.id !== btnId));
  }

  async function handleSaveCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;

    setIsSaving(true);
    try {
      const normalizedKey =
        key.trim() ||
        title
          .trim()
          .replace(/\s+/g, "_")
          .replace(/[^A-Za-z0-9_]/g, "")
          .toUpperCase() ||
        `CAT_${Date.now().toString().slice(-4)}`;

      const res = await upsertSmsCategoryAction({
        id: editingCategory?.id,
        key: normalizedKey,
        title: title.trim(),
        description: description.trim() || null,
        buttons,
        isActive,
        sortOrder: editingCategory?.sortOrder ?? visibleCategories.length + 1,
      });

      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا در ذخیره دسته‌بندی",
          description: res.error || "ذخیره انجام نشد.",
        });
        return;
      }

      toastManager.add({
        type: "success",
        title: "دسته‌بندی ذخیره شد",
        description: `دسته‌بندی «${title.trim()}» و دکمه‌های اختصاصی آن ثبت شد.`,
      });
      resetForm();
      router.refresh();
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDeleteCategory(id: string) {
    setDeletingId(id);
    try {
      const res = await deleteSmsCategoryAction(id);
      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا در حذف دسته‌بندی",
          description: res.error || "حذف انجام نشد.",
        });
        return;
      }

      if (id.startsWith("default-cat-")) {
        setDismissedDefaultIds((prev) =>
          prev.includes(id) ? prev : [...prev, id]
        );
      }

      toastManager.add({
        type: "success",
        title: "دسته‌بندی حذف شد",
      });

      if (editingCategory?.id === id) {
        resetForm();
      }
      router.refresh();
    } finally {
      setDeletingId(null);
    }
  }

  async function handleAssignTemplate(e: React.FormEvent) {
    e.preventDefault();
    const tpl = templates.find(
      (t) => t.id === selectedTemplateId || t.templateName === selectedTemplateId
    );
    if (!tpl || !targetCategoryKey) return;

    setIsLinking(true);
    try {
      const res = await assignTemplateToCategoryAction({
        templateId: tpl.id.startsWith("default-tpl-") ? null : tpl.id,
        templateName: tpl.templateName,
        kavenegarTemplateId: tpl.kavenegarTemplateId,
        patternText: tpl.patternText,
        sendMethod: tpl.sendMethod,
        categoryKey: targetCategoryKey,
      });

      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا در اتصال الگو",
          description: res.error || "اتصال انجام نشد.",
        });
        return;
      }

      toastManager.add({
        type: "success",
        title: "الگو به دسته‌بندی متصل شد",
        description: `الگوی «${tpl.title}» در دسته‌بندی انتخاب‌شده قرار گرفت.`,
      });
      setSelectedTemplateId("");
      router.refresh();
    } finally {
      setIsLinking(false);
    }
  }

  async function handleUnassignTemplate(
    tpl: AdminSmsTemplateItem,
    categoryKey: string
  ) {
    const busyKey = `${tpl.id}-${categoryKey}`;
    setUnassigningId(busyKey);
    try {
      const res = await unassignTemplateFromCategoryAction({
        templateId: tpl.id,
        templateName: tpl.templateName,
        categoryKey,
      });

      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا در حذف الگو از دسته",
          description: res.error || "عملیات انجام نشد.",
        });
        return;
      }

      toastManager.add({
        type: "success",
        title: "الگو از دسته‌بندی جدا شد",
        description: `اتصال «${tpl.title}» از این دسته‌بندی برداشته شد.`,
      });
      router.refresh();
    } finally {
      setUnassigningId(null);
    }
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto w-full" dir="rtl">
      <div>
        <h1 className="text-xl font-bold tracking-tight">
          دسته‌بندی پیام‌ها، الگوها و دکمه‌های متغیر اختصاصی
        </h1>
        <p className="text-xs text-muted-foreground mt-1">
          برای هر دسته‌بندی دکمه‌های متن ثابت بدون توکن (مثل نام کلینیک) یا دکمه‌های توکن‌دار تعریف کنید
        </p>
      </div>

      {templates.length > 0 && (
        <Card className="border-border/60 shadow-xs">
          <CardHeader className="pb-3 border-b border-border/40">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Link2 className="size-4 text-primary" />
              اتصال الگوی موجود / دریافت‌شده از کاوه‌نگار به دسته‌بندی
            </CardTitle>
            <CardDescription className="text-xs">
              هر الگو را به یک دسته‌بندی وصل کنید تا در مسیر اختصاصی همان دسته برای ادمین و کلینیک قابل استفاده باشد
            </CardDescription>
          </CardHeader>
          <form onSubmit={handleAssignTemplate}>
            <CardContent className="pt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                value={selectedTemplateId}
                onChange={(e) => setSelectedTemplateId(e.target.value)}
                className="h-9 rounded-md border border-input bg-background px-2.5 text-xs"
              >
                <option value="">انتخاب الگو...</option>
                {templates.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.title} ({tpl.templateName})
                  </option>
                ))}
              </select>

              <select
                value={targetCategoryKey}
                onChange={(e) => setTargetCategoryKey(e.target.value)}
                className="h-9 rounded-md border border-input bg-background px-2.5 text-xs"
              >
                {visibleCategories.map((cat) => (
                  <option key={cat.key} value={cat.key}>
                    {cat.title} ({cat.key})
                  </option>
                ))}
              </select>

              <Button
                type="submit"
                size="sm"
                disabled={isLinking || !selectedTemplateId}
                className="h-9 text-xs gap-1.5"
              >
                <Link2 className="size-3.5" />
                {isLinking ? "در حال اتصال..." : "اتصال الگو به دسته"}
              </Button>
            </CardContent>
          </form>
        </Card>
      )}

      <Card className="border-border/60 shadow-xs">
        <CardHeader className="pb-3 border-b border-border/40 flex flex-row items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <FolderPlus className="size-4 text-primary" />
              {editingCategory
                ? `ویرایش دسته‌بندی «${editingCategory.title}»`
                : "ایجاد دسته‌بندی جدید و تعریف دکمه‌های اختصاصی"}
            </CardTitle>
            <CardDescription className="text-xs">
              برای درج نام کلینیک بدون توکن در متن الگو، نوع دکمه را روی «متن ثابت بدون توکن» بگذارید
            </CardDescription>
          </div>
          {editingCategory && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={resetForm}
              className="text-xs gap-1"
            >
              <RotateCcw className="size-3.5" />
              دسته‌بندی جدید
            </Button>
          )}
        </CardHeader>

        <form onSubmit={handleSaveCategory}>
          <CardContent className="space-y-5 pt-4">
            <FieldGroup className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium">عنوان دسته‌بندی *</label>
                <Input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثلاً: جابه‌جایی نوبت"
                  className="text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium">کلید سیستمی انگلیسی *</label>
                <Input
                  dir="ltr"
                  value={key}
                  onChange={(e) =>
                    setKey(e.target.value.replace(/[^A-Za-z0-9_]/g, ""))
                  }
                  placeholder="APPOINTMENT_RESCHEDULE"
                  className="text-xs font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium">توضیح کوتاه</label>
                <Input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="مثلاً: دکمه‌های تاریخ و ساعت نوبت جدید"
                  className="text-xs"
                />
              </div>
            </FieldGroup>

            <div className="rounded-xl border border-border/60 bg-muted/20 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold flex items-center gap-1.5">
                  <Sparkles className="size-3.5 text-primary" />
                  تعریف دکمه جدید برای این دسته‌بندی
                </span>
                <Badge variant="outline" className="text-[11px] tabular-nums">
                  {buttons.length.toLocaleString("fa-IR")} دکمه
                </Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                <select
                  value={buttonKind}
                  onChange={(e) => {
                    const nextKind = e.target.value as ButtonInsertKind;
                    setButtonKind(nextKind);
                    if (nextKind === "STATIC_TEXT") {
                      setNewBtnVarKey("clinicName");
                      if (!newBtnLabel.trim()) setNewBtnLabel("نام کلینیک");
                      if (!newBtnStaticValue.trim())
                        setNewBtnStaticValue("کلینیک آراما");
                    }
                  }}
                  className="h-9 rounded-md border border-input bg-background px-2 text-xs font-medium"
                >
                  <option value="STATIC_TEXT">
                    متن ثابت بدون توکن (مثلاً نام کلینیک)
                  </option>
                  <option value="TOKEN_TEXT">توکن متنی (%)</option>
                  <option value="TOKEN_NUMERIC">توکن عددی ($ در صوت)</option>
                </select>

                <Input
                  value={newBtnLabel}
                  onChange={(e) => setNewBtnLabel(e.target.value)}
                  placeholder="عنوان دکمه (مثلاً: نام کلینیک)"
                  className="text-xs bg-background"
                />

                {buttonKind === "STATIC_TEXT" ? (
                  <Input
                    value={newBtnStaticValue}
                    onChange={(e) => setNewBtnStaticValue(e.target.value)}
                    placeholder="متن ثابت درج‌شونده (مثلاً: کلینیک آراما)"
                    className="text-xs bg-background"
                  />
                ) : (
                  <select
                    value={newBtnVarKey}
                    onChange={(e) => handleSelectPresetVariable(e.target.value)}
                    className="h-9 rounded-md border border-input bg-background px-2 text-xs"
                  >
                    {SITE_SMS_VARIABLES.map((v) => (
                      <option key={v.key} value={v.key}>
                        {v.label} ({v.key})
                      </option>
                    ))}
                  </select>
                )}

                {buttonKind === "STATIC_TEXT" ? (
                  <div className="h-9 rounded-md border border-dashed border-border bg-background/60 px-2.5 flex items-center text-[11px] text-muted-foreground">
                    بدون توکن (% / $)
                  </div>
                ) : (
                  <select
                    value={newBtnSlot}
                    onChange={(e) =>
                      setNewBtnSlot(e.target.value as KavenegarTokenSlot)
                    }
                    className="h-9 rounded-md border border-input bg-background px-2 text-xs font-mono"
                  >
                    {TOKEN_SLOTS.map((slot) => (
                      <option key={slot} value={slot}>
                        {slot}
                      </option>
                    ))}
                  </select>
                )}

                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={handleAddButton}
                  className="h-9 text-xs gap-1"
                >
                  <Plus className="size-3.5" />
                  افزودن دکمه
                </Button>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                {buttons.length === 0 ? (
                  <span className="text-xs text-muted-foreground">
                    هنوز دکمه‌ای برای این دسته تعریف نشده است.
                  </span>
                ) : (
                  buttons.map((btn) => (
                    <div
                      key={btn.id}
                      className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-background px-3 py-1.5 text-xs"
                    >
                      <span className="font-medium">+ {btn.label}</span>
                      {btn.isStaticText ? (
                        <Badge
                          variant="outline"
                          className="text-[10px] px-1.5 py-0"
                        >
                          بدون توکن: {btn.sampleValue || btn.label}
                        </Badge>
                      ) : (
                        <>
                          <span className="font-mono text-[10px] text-muted-foreground">
                            ({btn.tokenSlot})
                          </span>
                          {btn.isNumeric && (
                            <Badge
                              variant="outline"
                              className="text-[10px] px-1.5 py-0"
                            >
                              $ عدد
                            </Badge>
                          )}
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => handleRemoveButton(btn.id)}
                        className="text-destructive hover:opacity-80"
                        aria-label={`حذف دکمه ${btn.label}`}
                      >
                        <Trash2 className="size-3" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </CardContent>

          <CardFooter className="border-t border-border/40 pt-3 flex items-center justify-between">
            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
              />
              <span>دسته‌بندی فعال باشد</span>
            </label>

            <Button
              type="submit"
              size="sm"
              disabled={isSaving}
              className="gap-1.5 text-xs"
            >
              <Save className="size-3.5" />
              {isSaving ? "در حال ذخیره..." : "ذخیره دسته‌بندی"}
            </Button>
          </CardFooter>
        </form>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {visibleCategories.map((cat) => {
          const catTemplates = templates.filter(
            (t) => t.eventCategory === cat.key
          );

          return (
            <Card key={cat.id} className="border-border/60 shadow-xs">
              <CardHeader className="pb-2 flex flex-row items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="text-sm font-bold">
                      {cat.title}
                    </CardTitle>
                    <Badge variant="outline" className="font-mono text-[10px]">
                      {cat.key}
                    </Badge>
                    <Badge
                      variant="secondary"
                      className="text-[10px] tabular-nums"
                    >
                      {catTemplates.length.toLocaleString("fa-IR")} الگو
                    </Badge>
                  </div>
                  {cat.description && (
                    <CardDescription className="text-xs">
                      {cat.description}
                    </CardDescription>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  <Button
                    render={
                      <Link
                        href={`/admin-dashboard/sms/categories/${encodeURIComponent(
                          cat.key
                        )}`}
                      />
                    }
                    nativeButton={false}
                    size="sm"
                    variant="secondary"
                    className="h-7 text-xs gap-1"
                  >
                    <span>الگوها</span>
                    <ArrowUpLeft className="size-3" />
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs"
                    onClick={() => startEdit(cat)}
                  >
                    ویرایش
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 text-xs text-destructive hover:text-destructive"
                    disabled={deletingId === cat.id}
                    onClick={() => handleDeleteCategory(cat.id)}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </CardHeader>

              <CardContent className="pt-2 space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {cat.buttons.map((btn) => (
                    <Badge
                      key={btn.id}
                      variant="secondary"
                      className="text-[11px] font-normal gap-1"
                    >
                      <span>+ {btn.label}</span>
                      <span className="font-mono text-[10px] opacity-75">
                        {btn.isStaticText
                          ? "بدون توکن"
                          : btn.isNumeric
                          ? `$${btn.tokenSlot}`
                          : `%${btn.tokenSlot}`}
                      </span>
                    </Badge>
                  ))}
                </div>

                {catTemplates.length > 0 && (
                  <div className="rounded-lg border border-border/50 bg-muted/20 p-2.5 space-y-1.5">
                    <div className="text-[11px] font-medium text-muted-foreground">
                      الگوهای متصل به این دسته:
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {catTemplates.map((tpl) => {
                        const busyKey = `${tpl.id}-${cat.key}`;
                        return (
                          <div
                            key={tpl.id}
                            className="inline-flex items-center gap-1.5 rounded-md border border-border/70 bg-background px-2 py-1 text-[11px]"
                          >
                            <span className="font-medium">{tpl.title}</span>
                            <span className="font-mono text-[10px] text-muted-foreground">
                              ({tpl.templateName})
                            </span>
                            <button
                              type="button"
                              disabled={unassigningId === busyKey}
                              onClick={() =>
                                handleUnassignTemplate(tpl, cat.key)
                              }
                              className="text-destructive hover:opacity-80 inline-flex items-center gap-0.5 text-[10px]"
                              title="حذف اتصال از این دسته"
                            >
                              <Unlink className="size-3" />
                              <span>حذف از دسته</span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
