// components/admin-dashboard/clinic-profile/types.ts
import type { PlanTier } from "@prisma/client";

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

export interface SocialChannelItem {
  handle?: string;
  channel?: string;
  phone: string;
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
  tickets?: ClinicTicketSummary[];
  smsLogs?: ClinicSmsSummary[];
  subscriptions?: ClinicSubscriptionSummary[];
}

export interface ClinicProfileProps {
  initialData?: ClinicProfileData;
}
