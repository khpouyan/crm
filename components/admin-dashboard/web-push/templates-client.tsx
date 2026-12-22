"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  XCircle,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toastManager } from "@/components/ui/toast";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  ResponsiveDialog,
  ResponsiveDialogTrigger,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogDesktopOnly,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogPanel,
  ResponsiveDialogTitle,
} from "@/components/ui/responsive-dialog";
import {
  renderWebPushTemplate,
  type WebPushVariableButton,
} from "@/lib/domain/web-push/templates";
import {
  deleteAdminWebPushTemplateAction,
  updateWebPushTemplateApprovalAction,
  upsertAdminWebPushTemplateAction,
} from "@/app/admin-dashboard/(dashboard)/web-push/actions";

interface CategoryOption {
  key: string;
  title: string;
  buttons: WebPushVariableButton[];
}

export interface AdminWebPushTemplateRow {
  id: string;
  categoryKey: string;
  clinicId: string | null;
  clinicName: string | null;
  title: string;
  body: string;
  approvalStatus: "Approved" | "PendingReview" | "Rejected";
  rejectionReason?: string | null;
  isActive: boolean;
}

export function AdminWebPushTemplatesClient({
  categories,
  templates,
}: {
  categories: CategoryOption[];
  templates: AdminWebPushTemplateRow[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();
  const [filterCat, setFilterCat] = React.useState("ALL");
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<AdminWebPushTemplateRow | null>(
    null
  );

  const [rejectTarget, setRejectTarget] =
    React.useState<AdminWebPushTemplateRow | null>(null);
  const [rejectionReason, setRejectionReason] = React.useState("");

  const [categoryKey, setCategoryKey] = React.useState(
    categories[0]?.key || "APPOINTMENT_BOOKED"
  );
  const [title, setTitle] = React.useState("");
  const [body, setBody] = React.useState("");
  const [approvalStatus, setApprovalStatus] = React.useState<
    "Approved" | "PendingReview" | "Rejected"
  >("Approved");
  const [isActive, setIsActive] = React.useState(true);

  const bodyTextareaRef = React.useRef<HTMLTextAreaElement | null>(null);

  const activeCategory = React.useMemo(
    () => categories.find((c) => c.key === categoryKey),
    [categories, categoryKey]
  );

  const filteredTemplates = React.useMemo(
    () =>
      filterCat === "ALL"
        ? templates
        : templates.filter((t) => t.categoryKey === filterCat),
    [templates, filterCat]
  );

  const previewText = React.useMemo(() => {
    const sampleVars: Record<string, string> = {};
    for (const b of activeCategory?.buttons || []) {
      sampleVars[b.key] = b.sample || b.label;
    }
    return renderWebPushTemplate(body, sampleVars);
  }, [body, activeCategory]);

  function openModal(item?: AdminWebPushTemplateRow) {
    if (item) {
      setEditing(item);
      setCategoryKey(item.categoryKey);
      setTitle(item.title);
      setBody(item.body);
      setApprovalStatus(item.approvalStatus);
      setRejectionReason(item.rejectionReason || "");
      setIsActive(item.approvalStatus === "Rejected" ? false : item.isActive);
    } else {
      setEditing(null);
      setCategoryKey(
        filterCat !== "ALL"
          ? filterCat
          : categories[0]?.key || "APPOINTMENT_BOOKED"
      );
      setTitle("");
      setBody("");
      setApprovalStatus("Approved");
      setRejectionReason("");
      setIsActive(true);
    }
    setDialogOpen(true);
  }

  function insertVariable(varKey: string) {
    const snippet = `{${varKey}}`;
    const el = bodyTextareaRef.current;

    const start =
      el && typeof el.selectionStart === "number" ? el.selectionStart : body.length;
    const end =
      el && typeof el.selectionEnd === "number" ? el.selectionEnd : body.length;

    const before = body.slice(0, start);
    const after = body.slice(end);
    const needsLeadingSpace =
      before.length > 0 && !/\s$/.test(before) && !/^\s/.test(snippet);
    const needsTrailingSpace =
      after.length > 0 && !/^\s/.test(after) && !/\s$/.test(snippet);

    const inserted = `${needsLeadingSpace ? " " : ""}${snippet}${
      needsTrailingSpace ? " " : ""
    }`;
    const nextBody = `${before}${inserted}${after}`;
    const nextCursorPos = before.length + inserted.length;

    setBody(nextBody);

    requestAnimationFrame(() => {
      const target = bodyTextareaRef.current;
      if (!target) return;
      target.focus();
      target.setSelectionRange(nextCursorPos, nextCursorPos);
    });
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await upsertAdminWebPushTemplateAction({
        id: editing?.id,
        categoryKey,
        title,
        body,
        approvalStatus,
        rejectionReason,
        isActive: approvalStatus === "Rejected" ? false : isActive,
      });
      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا",
          description: res.error,
        });
        return;
      }
      toastManager.add({ type: "success", title: "الگوی وب‌پوش ذخیره شد" });
      setDialogOpen(false);
      router.refresh();
    });
  }

  function handleApprove(id: string) {
    startTransition(async () => {
      const res = await updateWebPushTemplateApprovalAction(id, "Approved");
      if (res.success) {
        toastManager.add({
          type: "success",
          title: "الگو تایید شد",
          description: "اکنون کلینیک می‌تواند این قالب را فعال کند.",
        });
        router.refresh();
      }
    });
  }

  function handleConfirmReject(e: React.FormEvent) {
    e.preventDefault();
    if (!rejectTarget) return;
    startTransition(async () => {
      const res = await updateWebPushTemplateApprovalAction(
        rejectTarget.id,
        "Rejected",
        rejectionReason
      );
      if (res.success) {
        toastManager.add({
          type: "success",
          title: "الگو رد شد",
          description: "علت رد شدن برای کلینیک نمایش داده می‌شود.",
        });
        setRejectTarget(null);
        setRejectionReason("");
        router.refresh();
      }
    });
  }

  function handleDelete(id: string) {
    startTransition(async () => {
      const res = await deleteAdminWebPushTemplateAction(id);
      if (res.success) {
        toastManager.add({ type: "success", title: "الگو حذف شد" });
        router.refresh();
      }
    });
  }

  const filterItems = [
    { value: "ALL", label: "همه دسته‌بندی‌ها" },
    ...categories.map((c) => ({ value: c.key, label: c.title })),
  ];

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">
            مدیریت و تایید الگوهای وب‌پوش
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            ساخت قالب‌های آماده پلتفرم و بررسی و تایید پیام‌های اختصاصی کلینیک‌ها
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={filterCat}
            items={filterItems}
            onValueChange={(v) => setFilterCat(v || "ALL")}
          >
            <SelectTrigger className="w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {filterItems.map((it) => (
                <SelectItem key={it.value} value={it.value}>
                  {it.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button
            type="button"
            size="sm"
            className="gap-1.5"
            onClick={() => openModal()}
          >
            <Plus className="size-4" />
            افزودن الگوی آماده
          </Button>
        </div>
      </div>

      {filteredTemplates.length === 0 ? (
        <div className="rounded-2xl border border-dashed bg-card py-14 text-center text-sm text-muted-foreground">
          هنوز الگوی وب‌پوشی در این دسته‌بندی ثبت نشده است.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredTemplates.map((tpl) => {
            const catTitle =
              categories.find((c) => c.key === tpl.categoryKey)?.title ||
              tpl.categoryKey;
            return (
              <div
                key={tpl.id}
                className="flex flex-col justify-between rounded-2xl border border-border/80 bg-card p-4 shadow-2xs"
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-bold">{tpl.title}</h2>
                      <Badge variant="outline" className="text-[10px]">
                        {catTitle}
                      </Badge>
                      {tpl.clinicName ? (
                        <Badge variant="secondary" className="text-[10px]">
                          کلینیک: {tpl.clinicName}
                        </Badge>
                      ) : (
                        <Badge className="text-[10px]">پیش‌فرض پلتفرم</Badge>
                      )}
                    </div>

                    <Badge
                      variant={
                        tpl.approvalStatus === "Approved"
                          ? "default"
                          : tpl.approvalStatus === "Rejected"
                          ? "destructive"
                          : "secondary"
                      }
                      className="text-[10px]"
                    >
                      {tpl.approvalStatus === "Approved"
                        ? "تایید شده"
                        : tpl.approvalStatus === "Rejected"
                        ? "رد شده"
                        : "در انتظار بررسی"}
                    </Badge>
                  </div>

                  <p className="rounded-xl bg-muted/40 p-3 text-xs leading-relaxed text-foreground">
                    {tpl.body}
                  </p>

                  {tpl.approvalStatus === "Rejected" && tpl.rejectionReason && (
                    <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                      علت رد: {tpl.rejectionReason}
                    </p>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-end gap-1.5 border-t border-border/70 pt-3">
                  {tpl.approvalStatus !== "Approved" && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-8 gap-1 text-xs text-emerald-600"
                      disabled={isPending}
                      onClick={() => handleApprove(tpl.id)}
                    >
                      <CheckCircle2 className="size-3.5" />
                      تایید
                    </Button>
                  )}
                  {tpl.approvalStatus !== "Rejected" && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-8 gap-1 text-xs text-destructive"
                      disabled={isPending}
                      onClick={() => {
                        setRejectTarget(tpl);
                        setRejectionReason(tpl.rejectionReason || "");
                      }}
                    >
                      <XCircle className="size-3.5" />
                      رد
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-8 text-xs"
                    onClick={() => openModal(tpl)}
                  >
                    <Pencil className="ml-1 size-3.5" />
                    ویرایش
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-8 text-xs text-destructive"
                    disabled={isPending}
                    onClick={() => handleDelete(tpl.id)}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ResponsiveDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        drawerPosition="bottom"
      >
        <ResponsiveDialogTrigger
          aria-hidden="true"
          className="sr-only"
          tabIndex={-1}
        />
        <ResponsiveDialogContent className="sm:max-w-lg">
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>
              {editing ? "ویرایش الگوی وب‌پوش" : "افزودن الگوی آماده وب‌پوش"}
            </ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              از دکمه‌های متغیر زیر برای درج خودکار اطلاعات کلینیک، مراجع و نوبت استفاده کنید.
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>

          <form onSubmit={handleSave} className="contents">
            <ResponsiveDialogPanel className="no-scrollbar max-h-[70vh] overflow-y-auto">
              <FieldGroup className="space-y-4">
                <Field>
                  <FieldLabel>دسته‌بندی *</FieldLabel>
                  <Select
                    value={categoryKey}
                    items={categories.map((c) => ({
                      value: c.key,
                      label: c.title,
                    }))}
                    onValueChange={(v) =>
                      setCategoryKey(v || categories[0]?.key || "")
                    }
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((c) => (
                        <SelectItem key={c.key} value={c.key}>
                          {c.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>

                <Field>
                  <FieldLabel>عنوان پیام *</FieldLabel>
                  <Input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="مثلاً: تایید ثبت نوبت"
                    required
                  />
                </Field>

                {activeCategory && activeCategory.buttons.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="text-xs font-semibold text-muted-foreground">
                      دکمه‌های متغیر این دسته (در محل کرسر درج می‌شوند):
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {activeCategory.buttons.map((b) => (
                        <Button
                          key={b.key}
                          type="button"
                          size="sm"
                          variant="secondary"
                          className="h-7 text-xs"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => insertVariable(b.key)}
                        >
                          + {b.label}
                        </Button>
                      ))}
                    </div>
                  </div>
                )}

                <Field>
                  <FieldLabel>متن پیام وب‌پوش *</FieldLabel>
                  <Textarea
                    ref={bodyTextareaRef}
                    rows={3}
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    placeholder="{clientName} عزیز، نوبت {serviceTitle} شما برای تاریخ {date} ساعت {time} ثبت شد."
                    required
                  />
                </Field>

                {body.trim() && (
                  <div className="rounded-xl border border-primary/25 bg-primary/5 p-3 text-xs">
                    <p className="font-bold text-primary">پیش‌نمایش نوتیفیکیشن:</p>
                    <p className="mt-1 font-semibold">آراما کلینیک</p>
                    <p className="mt-0.5 text-muted-foreground">
                      {title || "عنوان پیام"} — {previewText}
                    </p>
                  </div>
                )}

                {approvalStatus !== "Rejected" && (
                  <div className="flex items-center justify-between rounded-xl border p-3">
                    <span className="text-xs font-semibold">الگو فعال باشد</span>
                    <Switch checked={isActive} onCheckedChange={setIsActive} />
                  </div>
                )}
              </FieldGroup>
            </ResponsiveDialogPanel>

            <ResponsiveDialogFooter>
              <ResponsiveDialogDesktopOnly>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setDialogOpen(false)}
                  disabled={isPending}
                >
                  انصراف
                </Button>
              </ResponsiveDialogDesktopOnly>
              <Button type="submit" disabled={isPending} className="w-full sm:w-auto">
                {isPending && <Loader2 className="ml-1.5 size-4 animate-spin" />}
                ذخیره الگو
              </Button>
            </ResponsiveDialogFooter>
          </form>
        </ResponsiveDialogContent>
      </ResponsiveDialog>

      <ResponsiveDialog
        open={Boolean(rejectTarget)}
        onOpenChange={(open) => {
          if (!open && !isPending) setRejectTarget(null);
        }}
        drawerPosition="bottom"
      >
        <ResponsiveDialogTrigger
          aria-hidden="true"
          className="sr-only"
          tabIndex={-1}
        />
        <ResponsiveDialogContent className="sm:max-w-md">
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>رد کردن قالب وب‌پوش</ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              علت رد شدن قالب «{rejectTarget?.title}» را برای اطلاع کلینیک بنویسید.
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>

          <form onSubmit={handleConfirmReject} className="contents">
            <ResponsiveDialogPanel>
              <Field>
                <FieldLabel>علت رد شدن *</FieldLabel>
                <Textarea
                  required
                  rows={3}
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="مثلاً: استفاده از متغیر نامعتبر یا متن نامناسب..."
                />
              </Field>
            </ResponsiveDialogPanel>
            <ResponsiveDialogFooter>
              <ResponsiveDialogDesktopOnly>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setRejectTarget(null)}
                  disabled={isPending}
                >
                  انصراف
                </Button>
              </ResponsiveDialogDesktopOnly>
              <Button
                type="submit"
                variant="destructive"
                disabled={isPending}
                className="gap-1.5"
              >
                <XCircle className="size-4" />
                {isPending ? "در حال ثبت..." : "ثبت رد و اعلام علت"}
              </Button>
            </ResponsiveDialogFooter>
          </form>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </div>
  );
}
