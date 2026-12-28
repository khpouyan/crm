import { redirect } from "next/navigation";
import { getCurrentClinicContext } from "@/lib/auth/session";
import { AiAssistantClient } from "@/components/clinic-dashboard/ai-assistant/ai-assistant-client";

export default async function AiAssistantPage() {
  const ctx = await getCurrentClinicContext();
  if (!ctx) {
    redirect("/clinic-dashboard/login");
  }

  return <AiAssistantClient clinicName={ctx.clinic.name} />;
}
