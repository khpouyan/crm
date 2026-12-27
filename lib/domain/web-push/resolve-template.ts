import { prisma } from "@/lib/core/prisma";
import { renderWebPushTemplate } from "@/lib/domain/web-push/templates";

export async function resolveAdminWebPushTemplate(params: {
  categoryKey: string;
  clinicId: string;
  vars: Record<string, string | number | null | undefined>;
  fallbackTitle: string;
  fallbackBody: string;
}): Promise<{ title: string; body: string; templateId: string | null }> {
  const { categoryKey, clinicId, vars, fallbackTitle, fallbackBody } = params;

  const clinicTemplate = await prisma.webPushTemplate.findFirst({
    where: {
      categoryKey,
      clinicId,
      isActive: true,
      approvalStatus: "Approved",
    },
    orderBy: { updatedAt: "desc" },
    select: { id: true, title: true, body: true },
  });

  const platformTemplate =
    clinicTemplate ??
    (await prisma.webPushTemplate.findFirst({
      where: {
        categoryKey,
        clinicId: null,
        isActive: true,
        approvalStatus: "Approved",
      },
      orderBy: { updatedAt: "desc" },
      select: { id: true, title: true, body: true },
    }));

  if (!platformTemplate) {
    return {
      title: fallbackTitle,
      body: renderWebPushTemplate(fallbackBody, vars),
      templateId: null,
    };
  }

  return {
    title: renderWebPushTemplate(platformTemplate.title, vars),
    body: renderWebPushTemplate(platformTemplate.body, vars),
    templateId: platformTemplate.id,
  };
}
