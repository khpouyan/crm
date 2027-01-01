// components/clinic-dashboard/ai-assistant/ai-service-catalog-draft-card.tsx
"use client";

import * as React from "react";
import {
  Layers,
  Plus,
  Trash2,
  Package,
  Clock,
  Loader2,
  X,
  AlertTriangle,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Field, FieldLabel } from "@/components/ui/field";
import { PriceInput } from "@/components/ui/price-input";
import type {
  DraftCatalogSubService,
  DraftServiceCatalogPayload,
} from "@/lib/ai/service-catalog-tools";

interface AiServiceCatalogDraftCardProps {
  title: string;
  summary: string;
  payload: DraftServiceCatalogPayload;
  isConfirming: boolean;
  onChange: (nextPayload: DraftServiceCatalogPayload) => void;
  onConfirm: () => void;
  onCancel: () => void;
}

export function AiServiceCatalogDraftCard({
  title,
  summary,
  payload,
  isConfirming,
  onChange,
  onConfirm,
  onCancel,
}: AiServiceCatalogDraftCardProps) {
  const hasInvalidSubPrice = payload.subServices.some(
    (s) => s.title.trim() !== "" && s.price <= 0
  );
  const missingRequiredSubs =
    payload.mode === "UPSERT_SUBSERVICES" &&
    payload.subServices.filter((s) => s.title.trim() !== "").length === 0;

  const canConfirm =
    !isConfirming &&
    payload.serviceTitle.trim().length > 0 &&
    !hasInvalidSubPrice &&
    !missingRequiredSubs;

  function updateSub(
    uid: string,
    updater: (s: DraftCatalogSubService) => DraftCatalogSubService
  ) {
    onChange({
      ...payload,
      subServices: payload.subServices.map((s) =>
        s.uid === uid ? updater(s) : s
      ),
    });
  }

  function addEmptySubService() {
    onChange({
      ...payload,
      subServices: [
        ...payload.subServices,
        {
          uid: crypto.randomUUID(),
          title: "",
          price: 0,
          overrideTiming: false,
          attributes: [],
          defaultProducts: [],
        },
      ],
    });
  }

  return (
    <div className="rounded-xl border border-violet-500/40 bg-background/85 p-4 shadow-sm backdrop-blur-md">
      <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
        <Layers className="size-4 text-violet-600 dark:text-violet-400" />
        <span>{title}</span>
      </div>
      <p className="mb-3 text-xs text-muted-foreground">{summary}</p>

      {payload.warnings && payload.warnings.length > 0 && (
        <div className="mb-3 space-y-1 rounded-lg border border-amber-500/40 bg-amber-500/10 p-2.5 text-xs text-amber-800 dark:text-amber-300">
          {payload.warnings.map((w, i) => (
            <div key={i} className="flex items-start gap-1.5">
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
              <span>{w}</span>
            </div>
          ))}
        </div>
      )}

      {/* مشخصات خدمت اصلی (در حالت CREATE یا UPDATE) */}
      {payload.updateParentService ? (
        <div className="space-y-3 rounded-lg border bg-background/70 p-3">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <Field>
              <FieldLabel>عنوان خدمت اصلی *</FieldLabel>
              <Input
                value={payload.serviceTitle}
                onChange={(e) =>
                  onChange({ ...payload, serviceTitle: e.target.value })
                }
                placeholder="مثلاً بوتاکس، لیزر، فیشیال"
              />
            </Field>

            <Field>
              <FieldLabel>مدت زمان پیش‌فرض (دقیقه)</FieldLabel>
              <div className="relative">
                <Input
                  type="number"
                  min={5}
                  max={480}
                  dir="ltr"
                  value={payload.durationMinutes}
                  onChange={(e) =>
                    onChange({
                      ...payload,
                      durationMinutes: Math.max(5, Number(e.target.value) || 30),
                    })
                  }
                />
              </div>
            </Field>
          </div>

          <div className="flex flex-wrap items-center gap-5 pt-1 text-xs">
            <label className="flex cursor-pointer items-center gap-2 font-medium">
              <Switch
                checked={payload.taxEnabled}
                onCheckedChange={(v) =>
                  onChange({ ...payload, taxEnabled: Boolean(v) })
                }
              />
              مشمول مالیات
            </label>
            <label className="flex cursor-pointer items-center gap-2 font-medium">
              <Switch
                checked={payload.requiresPrivacy}
                onCheckedChange={(v) =>
                  onChange({ ...payload, requiresPrivacy: Boolean(v) })
                }
              />
              نیاز به اتاق خصوصی
            </label>
          </div>

          {payload.assignedStaffNames.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 border-t pt-2 text-xs">
              <Users className="size-3.5 text-muted-foreground" />
              <span className="text-muted-foreground">پرسنل مجاز:</span>
              {payload.assignedStaffNames.map((name, idx) => (
                <Badge key={idx} variant="secondary" className="text-[11px]">
                  {name}
                </Badge>
              ))}
            </div>
          )}

          {payload.defaultProducts.length > 0 && (
            <div className="space-y-1.5 border-t pt-2 text-xs">
              <div className="flex items-center gap-1 text-[11px] font-semibold text-muted-foreground">
                <Package className="size-3.5 text-primary" />
                <span>مصرفی‌های پیش‌فرض خدمت اصلی:</span>
              </div>
              {payload.defaultProducts.map((dp) => (
                <div
                  key={dp.uid}
                  className="flex items-center justify-between gap-2 rounded-md border bg-muted/30 px-2.5 py-1.5"
                >
                  <span className="font-medium">{dp.productName}</span>
                  <div className="flex items-center gap-1.5">
                    <Input
                      type="number"
                      step="0.1"
                      min="0.1"
                      dir="ltr"
                      className="h-7 w-16 bg-background px-1.5 text-center text-xs"
                      value={dp.quantity}
                      onChange={(e) => {
                        const qty = parseFloat(e.target.value) || 0;
                        onChange({
                          ...payload,
                          defaultProducts: payload.defaultProducts.map((item) =>
                            item.uid === dp.uid
                              ? { ...item, quantity: qty }
                              : item
                          ),
                        });
                      }}
                    />
                    <span className="text-[11px] text-muted-foreground">
                      {dp.unit}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-6 text-destructive hover:bg-destructive/10"
                      onClick={() =>
                        onChange({
                          ...payload,
                          defaultProducts: payload.defaultProducts.filter(
                            (item) => item.uid !== dp.uid
                          ),
                        })
                      }
                      title="حذف مصرفی پیش‌فرض"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="mb-2 flex items-center justify-between rounded-lg border bg-muted/30 px-3 py-2 text-xs">
          <span className="text-muted-foreground">خدمت اصلی مقصد:</span>
          <strong className="text-foreground">{payload.serviceTitle}</strong>
        </div>
      )}

      {/* بخش زیرسرویس‌ها */}
      <div className="mt-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold">
            زیرسرویس‌ها ({payload.subServices.length.toLocaleString("fa-IR")})
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 gap-1 px-2 text-[11px]"
            onClick={addEmptySubService}
          >
            <Plus className="size-3.5" />
            افزودن زیرسرویس
          </Button>
        </div>

        {payload.subServices.length === 0 ? (
          <p className="rounded-lg border border-dashed px-3 py-2.5 text-center text-[11px] text-muted-foreground">
            زیرسرویسی اضافه نشده است (می‌توانید فقط خدمت اصلی را بسازید یا همین الان زیرسرویس اضافه کنید).
          </p>
        ) : (
          <div className="space-y-2">
            {payload.subServices.map((sub) => (
              <div
                key={sub.uid}
                className="space-y-2 rounded-lg border bg-background/80 p-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge
                    variant={sub.id ? "secondary" : "outline"}
                    className="text-[10px]"
                  >
                    {sub.id ? "ویرایش زیرسرویس موجود" : "زیرسرویس جدید"}
                  </Badge>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-6 text-destructive hover:bg-destructive/10"
                    onClick={() =>
                      onChange({
                        ...payload,
                        subServices: payload.subServices.filter(
                          (item) => item.uid !== sub.uid
                        ),
                      })
                    }
                    title="حذف ردیف"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <Field>
                    <FieldLabel>عنوان زیرسرویس *</FieldLabel>
                    <Input
                      value={sub.title}
                      placeholder="مثلاً مصپورت، فول‌بادی..."
                      onChange={(e) =>
                        updateSub(sub.uid, (s) => ({
                          ...s,
                          title: e.target.value,
                        }))
                      }
                    />
                  </Field>

                  <Field>
                    <FieldLabel>قیمت (تومان) *</FieldLabel>
                    <PriceInput
                      locale="fa-IR"
                      min={0}
                      value={sub.price > 0 ? sub.price : null}
                      placeholder="مبلغ به تومان"
                      onValueChange={(val) =>
                        updateSub(sub.uid, (s) => ({
                          ...s,
                          price: Number(val) || 0,
                        }))
                      }
                    />
                  </Field>
                </div>

                {sub.overrideTiming && (
                  <div className="flex items-center gap-2 text-[11px]">
                    <Clock className="size-3.5 text-muted-foreground" />
                    <span className="text-muted-foreground">مدت اختصاصی:</span>
                    <Input
                      type="number"
                      min={5}
                      max={480}
                      dir="ltr"
                      className="h-7 w-20 text-center text-xs"
                      value={sub.durationMinutes ?? payload.durationMinutes}
                      onChange={(e) =>
                        updateSub(sub.uid, (s) => ({
                          ...s,
                          durationMinutes: Math.max(
                            5,
                            Number(e.target.value) || 30
                          ),
                        }))
                      }
                    />
                    <span className="text-muted-foreground">دقیقه</span>
                  </div>
                )}

                {sub.defaultProducts.length > 0 && (
                  <div className="space-y-1 border-t pt-2">
                    <div className="text-[11px] font-medium text-muted-foreground">
                      مصرفی پیش‌فرض این زیرسرویس:
                    </div>
                    {sub.defaultProducts.map((dp) => (
                      <div
                        key={dp.uid}
                        className="flex items-center justify-between gap-2 rounded bg-muted/30 px-2 py-1"
                      >
                        <span>{dp.productName}</span>
                        <div className="flex items-center gap-1.5">
                          <Input
                            type="number"
                            step="0.1"
                            min="0.1"
                            dir="ltr"
                            className="h-6 w-14 bg-background px-1 text-center text-[11px]"
                            value={dp.quantity}
                            onChange={(e) => {
                              const qty = parseFloat(e.target.value) || 0;
                              updateSub(sub.uid, (s) => ({
                                ...s,
                                defaultProducts: s.defaultProducts.map((c) =>
                                  c.uid === dp.uid ? { ...c, quantity: qty } : c
                                ),
                              }));
                            }}
                          />
                          <span className="text-[10px] text-muted-foreground">
                            {dp.unit}
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-5 text-destructive hover:bg-destructive/10"
                            onClick={() =>
                              updateSub(sub.uid, (s) => ({
                                ...s,
                                defaultProducts: s.defaultProducts.filter(
                                  (c) => c.uid !== dp.uid
                                ),
                              }))
                            }
                          >
                            <Trash2 className="size-3" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {hasInvalidSubPrice && (
        <p className="mt-2 text-[11px] font-medium text-destructive">
          برای تمام زیرسرویس‌ها باید قیمت معتبر (بیشتر از صفر) وارد شود.
        </p>
      )}

      <div className="mt-3 flex flex-col-reverse gap-2 sm:flex-row">
        <Button
          type="button"
          variant="outline"
          className="gap-1.5 sm:w-28"
          disabled={isConfirming}
          onClick={onCancel}
        >
          <X className="size-4" />
          انصراف
        </Button>
        <Button
          type="button"
          className="flex-1 gap-1.5"
          disabled={!canConfirm}
          onClick={onConfirm}
        >
          {isConfirming && <Loader2 className="size-4 animate-spin" />}
          تایید و ذخیره در کاتالوگ خدمات
        </Button>
      </div>
    </div>
  );
}
