"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  BellRing,
  Loader2,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { toastManager } from "@/components/ui/toast";
import {
  Field,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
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
import type { WebPushVariableButton } from "@/lib/domain/web-push/templates";
import {
  deleteWebPushCategoryAction,
  seedDefaultWebPushCategoriesAction,
  upsertWebPushCategoryAction,
} from "@/app/admin-dashboard/(dashboard)/web-push/actions";

export interface AdminWebPushCategoryRow {
  id: string;
  key: string;
  title: string;
  description: string | null;
  buttons: WebPushVariableButton[];
  isActive: boolean;
  sortOrder: number;
  templatesCount: number;
}

export function AdminWebPushCategoriesClient({
  categories,
}: {
  categories: AdminWebPushCategoryRow[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<AdminWebPushCategoryRow | null>(
    null
  );

  const [key, setKey] = React.useState("");
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [sortOrder, setSortOrder] = React.useState("0");
  const [isActive, setIsActive] = React.useState(true);
  const [buttons, setButtons] = React.useState<WebPushVariableButton[]>([]);

  function openModal(item?: AdminWebPushCategoryRow) {
    if (item) {
      setEditing(item);
      setKey(item.key);
      setTitle(item.title);
      setDescription(item.description || "");
      setSortOrder(String(item.sortOrder));
      setIsActive(item.isActive);
      setButtons(item.buttons.length > 0 ? item.buttons : []);
    } else {
      setEditing(null);
      setKey("");
      setTitle("");
      setDescription("");
      setSortOrder(String(categories.length + 1));
      setIsActive(true);
      setButtons([
        { key: "clinicName", label: "نام کلینیک", sample: "آراما کلینیک" },
        { key: "clientName", label: "نام مراجع", sample: "سارا محمدی" },
      ]);
    }
    setDialogOpen(true);
  }

  function handleSeedDefaults() {
    startTransition(async () => {
      const res = await seedDefaultWebPushCategoriesAction();
      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا",
          description: res.error,
        });
        return;
      }
      toastManager.add({
        type: "success",
        title: "دسته‌بندی‌های پیش‌فرض ایجاد شدند",
        description: "۱۴ دسته‌بندی استاندارد وب‌پوش با دکمه‌های متغیر ثبت شد.",
      });
      router.refresh();
    });
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await upsertWebPushCategoryAction({
        id: editing?.id,
        key,
        title,
        description,
        buttons,
        isActive,
        sortOrder: Number(sortOrder) || 0,
      });
      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا در ذخیره",
          description: res.error,
        });
        return;
      }
      toastManager.add({
        type: "success",
        title: "دسته‌بندی ذخیره شد",
      });
      setDialogOpen(false);
      router.refresh();
    });
  }

  function handleDelete(id: string) {
    startTransition(async () => {
      const res = await deleteWebPushCategoryAction(id);
      if (!res.success) {
        toastManager.add({
          type: "error",
          title: "خطا در حذف",
          description: res.error,
        });
        return;
      }
      toastManager.add({ type: "success", title: "دسته‌بندی حذف شد" });
      router.refresh();
    });
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">
            دسته‌بندی‌ها و دکمه‌های متغیر وب‌پوش
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            برای هر دسته‌بندی پیام وب‌پوش، دکمه‌های متغیر مجاز (مثل نام کلینیک، نام مراجع، تاریخ و...) را تعریف کنید
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isPending}
            className="gap-1.5"
            onClick={handleSeedDefaults}
          >
            <Sparkles className="size-4" />
            ایجاد دسته‌بندی‌های پیش‌فرض
          </Button>
          <Button
            type="button"
            size="sm"
            className="gap-1.5"
            onClick={() => openModal()}
          >
            <Plus className="size-4" />
            افزودن دسته‌بندی
          </Button>
        </div>
      </div>

      {categories.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed bg-card py-16 text-center">
          <BellRing className="mb-3 size-9 text-muted-foreground/60" />
          <p className="text-sm font-semibold">هنوز دسته‌بندی وب‌پوش تعریف نشده است</p>
          <p className="mt-1 text-xs text-muted-foreground">
            با یک کلیک می‌توانید ۱۴ دسته‌بندی استاندارد کلینیتو را بسازید.
          </p>
          <Button
            type="button"
            size="sm"
            className="mt-4 gap-1.5"
            disabled={isPending}
            onClick={handleSeedDefaults}
          >
            <Sparkles className="size-4" />
            ایجاد دسته‌بندی‌های پیش‌فرض
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="flex flex-col justify-between rounded-2xl border border-border/80 bg-card p-4 shadow-2xs"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold">{cat.title}</h2>
                    <span
                      dir="ltr"
                      className="font-mono text-[11px] text-muted-foreground"
                    >
                      {cat.key}
                    </span>
                  </div>
                  <Badge variant={cat.isActive ? "default" : "secondary"}>
                    {cat.isActive ? "فعال" : "غیرفعال"}
                  </Badge>
                </div>

                {cat.description && (
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {cat.description}
                  </p>
                )}

                <div className="flex flex-wrap gap-1.5">
                  {cat.buttons.map((b) => (
                    <Badge key={b.key} variant="outline" className="text-[10px]">
                      {b.label} ({`{${b.key}}`})
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-border/70 pt-3 text-xs">
                <span className="text-muted-foreground">
                  {cat.templatesCount.toLocaleString("fa-IR")} الگو
                </span>
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-8 text-xs"
                    onClick={() => openModal(cat)}
                  >
                    <Pencil className="ml-1 size-3.5" />
                    ویرایش
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-8 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                    disabled={isPending}
                    onClick={() => handleDelete(cat.id)}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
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
              {editing ? "ویرایش دسته‌بندی وب‌پوش" : "افزودن دسته‌بندی وب‌پوش"}
            </ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              دکمه‌های متغیر این بخش در زمان ساخت پیام توسط کلینیک‌ها نمایش داده می‌شوند.
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>

          <form onSubmit={handleSave} className="contents">
            <ResponsiveDialogPanel className="no-scrollbar max-h-[70vh] overflow-y-auto">
              <FieldGroup className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field>
                    <FieldLabel>عنوان فارسی *</FieldLabel>
                    <Input
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="مثلاً: ثبت نوبت"
                      required
                    />
                  </Field>
                  <Field>
                    <FieldLabel>کلید انگلیسی *</FieldLabel>
                    <Input
                      dir="ltr"
                      className="font-mono"
                      value={key}
                      onChange={(e) => setKey(e.target.value)}
                      placeholder="APPOINTMENT_BOOKED"
                      required
                    />
                  </Field>
                </div>

                <Field>
                  <FieldLabel>توضیحات</FieldLabel>
                  <Textarea
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </Field>

                <div className="flex items-center justify-between rounded-xl border p-3">
                  <span className="text-xs font-semibold">دسته‌بندی فعال باشد</span>
                  <Switch checked={isActive} onCheckedChange={setIsActive} />
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold">دکمه‌های متغیر مجاز</span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs"
                      onClick={() =>
                        setButtons((prev) => [
                          ...prev,
                          { key: "", label: "", sample: "" },
                        ])
                      }
                    >
                      <Plus className="ml-1 size-3" />
                      افزودن دکمه
                    </Button>
                  </div>

                  {buttons.map((btn, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-1 gap-2 rounded-xl border bg-muted/20 p-2.5 sm:grid-cols-12"
                    >
                      <Input
                        className="sm:col-span-4"
                        placeholder="برچسب (نام مراجع)"
                        value={btn.label}
                        onChange={(e) =>
                          setButtons((prev) =>
                            prev.map((b, i) =>
                              i === idx ? { ...b, label: e.target.value } : b
                            )
                          )
                        }
                      />
                      <Input
                        dir="ltr"
                        className="font-mono sm:col-span-4"
                        placeholder="clientName"
                        value={btn.key}
                        onChange={(e) =>
                          setButtons((prev) =>
                            prev.map((b, i) =>
                              i === idx ? { ...b, key: e.target.value } : b
                            )
                          )
                        }
                      />
                      <Input
                        className="sm:col-span-3"
                        placeholder="مقدار نمونه"
                        value={btn.sample}
                        onChange={(e) =>
                          setButtons((prev) =>
                            prev.map((b, i) =>
                              i === idx ? { ...b, sample: e.target.value } : b
                            )
                          )
                        }
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        className="text-destructive sm:col-span-1"
                        onClick={() =>
                          setButtons((prev) => prev.filter((_, i) => i !== idx))
                        }
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>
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
                ذخیره دسته‌بندی
              </Button>
            </ResponsiveDialogFooter>
          </form>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </div>
  );
}
