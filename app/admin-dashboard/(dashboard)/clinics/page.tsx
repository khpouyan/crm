// app/admin-dashboard/(dashboard)/clinics/page.tsx
import { getActivePlansForNewClinic, getAdminClinicsList } from "./queries";
import { ClinicsManagementList } from "@/components/admin-dashboard/clinics/clinics-management-list";

export const dynamic = "force-dynamic";

export default async function ClinicsPage() {
  const [clinics, plans] = await Promise.all([
    getAdminClinicsList(),
    getActivePlansForNewClinic(),
  ]);

  return <ClinicsManagementList initialClinics={clinics} plans={plans} />;
}
