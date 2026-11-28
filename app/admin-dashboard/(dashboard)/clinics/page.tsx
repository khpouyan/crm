// app/admin-dashboard/(dashboard)/clinics/page.tsx
import { getAdminClinicsList } from "./queries";
import { ClinicsManagementList } from "@/components/admin-dashboard/ClinicsManagementList";

export const dynamic = "force-dynamic";

export default async function ClinicsPage() {
  const clinics = await getAdminClinicsList();
  return <ClinicsManagementList initialClinics={clinics} />;
}
