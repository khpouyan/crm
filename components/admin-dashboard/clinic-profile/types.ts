// components/admin-dashboard/clinic-profile/types.ts
import type { PlanTier } from "@prisma/client";

export type ClinicModuleKey =
  | "storage"
  | "sms"
  | "voiceAssistant"
  | "socialAssistant"
  | "dataExport"
  | "commission"
  | "callCenter"
  | "smartFollowup";

export type ClinicModulesState = Record<ClinicModuleKey, boolean>;

export interface CustomClinicPlanConfig {
  id: string;
  name: string;
  tier: PlanTier;
  days: number;
  price: number;
  defaultModules: ClinicModulesState;
}

export interface ClinicTicketSummary {
  id: string;
  subject: string;
  department: string;
  status: string;
  priority: string;
  updatedAt: string;
}

export interface ClinicSmsSummary {
  id: string;
  title: string;
  mobileNumber: string;
  partsCount: number;
  status: string;
  sentAt: string;
}

export interface ClinicSubscriptionSummary {
  id: string;
  planTitle: string;
  paidAmount: number;
  status: string;
  endDate: string;
}

export interface ClinicSocials {
  instagram: { handle: string; phone: string };
  telegram: { channel: string; phone: string };
  bale: { channel: string; phone: string };
  rubika: { channel: string; phone: string };
  eitaa: { channel: string; phone: string };
}

export interface ClinicProfileData {
  id: string;
  name?: string;
  managerName?: string;
  registerPhone?: string;
  officePhone?: string;
  secondaryPhone?: string;
  postalCode?: string;
  medicalCouncilCode?: string;
  province?: string;
  city?: string;
  address?: string;
  website?: string;
  instagram?: string;
  logo?: string;
  currentPlan?: PlanTier;
  daysRemaining?: number;
  smsBalance?: number;
  socials?: Partial<ClinicSocials>;
  modules?: Partial<ClinicModulesState>;
  planDefaultModules?: Partial<Record<PlanTier, Partial<ClinicModulesState>>>;
  customPlans?: CustomClinicPlanConfig[];
  tickets?: ClinicTicketSummary[];
  smsLogs?: ClinicSmsSummary[];
  subscriptions?: ClinicSubscriptionSummary[];
}

export interface ClinicProfileProps {
  initialData?: ClinicProfileData;
}

export const DEFAULT_CLINIC_MODULES: ClinicModulesState = {
  storage: true,
  sms: true,
  voiceAssistant: false,
  socialAssistant: false,
  dataExport: true,
  commission: true,
  callCenter: false,
  smartFollowup: true,
};
