// lib/export/data-export.ts
import { hasClinicModuleAccess } from "@/lib/clinic-permissions";

export type ExportEntityType =
  | "CLIENTS"
  | "APPOINTMENTS"
  | "INVOICES"
  | "INVENTORY_PRODUCTS"
  | "INVENTORY_STOCK_IN"
  | "INVENTORY_STOCK_OUT"
  | "INVENTORY_SALES";

export async function checkClinicExportCapability(
  clinicId: string
): Promise<boolean> {
  if (!clinicId) return false;
  return hasClinicModuleAccess(clinicId, "data_export");
}
