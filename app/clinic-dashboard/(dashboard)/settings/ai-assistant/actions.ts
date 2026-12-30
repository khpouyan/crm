// app/clinic-dashboard/(dashboard)/settings/ai-assistant/actions.ts
"use server";

import { revalidatePath } from "next/cache";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/core/prisma";
import { getCurrentClinicContext } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions";
import {
  parseClinicAiConfig,
  type ClinicAiConfig,
} from "@/lib/ai/domain-packs";

export async function updateClinicAiConfigAction(
  input: Partial<ClinicAiConfig>
): Promise<
  | { success: true; config: ClinicAiConfig }
  | { success: false; error: string }
> {
  try {
    const ctx = await getCurrentClinicContext();
    if (!ctx) {
      return { success: false, error: "دسترسی غیرمجاز" };
    }

    const canManage =
      ctx.clinicUser.isOwner ||
      hasPermission(ctx.clinicUser, "management.settings");

    if (!canManage) {
      return {
        success: false,
        error: "شما مجوز ویرایش تنظیمات دستیار هوشمند کلینیک را ندارید.",
      };
    }

    const sanitized = parseClinicAiConfig(input);

    // در حالت غیر MANUAL، الزام انتخاب دستی بخش معنی ندارد
    if (sanitized.optimizationMode !== "MANUAL") {
      sanitized.requireDomainSelection = false;
    }

    await prisma.clinic.update({
      where: { id: ctx.clinicId },
      data: {
        aiConfig: sanitized as unknown as Prisma.InputJsonValue,
      },
    });

    revalidatePath("/clinic-dashboard/settings/ai-assistant");
    revalidatePath("/clinic-dashboard/ai-assistant");

    return { success: true, config: sanitized };
  } catch (err) {
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "خطا در ذخیره تنظیمات دستیار هوشمند.",
    };
  }
}
