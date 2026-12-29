// components/admin-dashboard/clinic-profile/types.ts
export type ClinicModuleKey =
  | "storage"
  | "sms"
  | "voiceAssistant"
  | "socialAssistant"
  | "dataExport"
  | "commission"
  | "callCenter"
  | "smartFollowup"
  | "smartMultiBooking";

export type ClinicModulesState = Record<ClinicModuleKey, boolean>;

export interface AvailableSystemPlan {
  id: string;
  name: string;
  description: string;
  durationDays: number;
  price: number;
  maxStaff: number;
  moduleKeys: string[];
  moduleTitles: string[];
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

export type ClinicWalletTxTypeValue =
  | "CHARGE"
  | "DEDUCT"
  | "REFUND"
  | "ADJUSTMENT";

export type ClinicWalletCategoryValue =
  | "AI_ASSISTANT"
  | "SMS"
  | "VOICE_CALL"
  | "STORAGE"
  | "SUBSCRIPTION"
  | "OTHER";

export interface ClinicWalletTransactionItem {
  id: string;
  type: ClinicWalletTxTypeValue;
  category: ClinicWalletCategoryValue;
  amount: number;
  balanceAfter: number;
  title: string;
  description: string | null;
  createdAt: string;
}

export interface ClinicWalletStatsSummary {
  totalChargedToman: number;
  totalDeductedToman: number;
  aiRequestsCount: number;
  aiTotalTokens: number;
  aiAudioSeconds: number;
  aiProviderCostToman: number;
  aiChargedToman: number;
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
  activePlanId?: string | null;
  activePlanName?: string;
  planStartedAt?: string | null;
  planExpiresAt?: string | null;
  daysRemaining?: number;
  smsBalance?: number;
  walletBalance?: number;
  walletSummary?: ClinicWalletStatsSummary;
  walletTransactions?: ClinicWalletTransactionItem[];
  maxStaffOverride?: number | null;
  effectiveMaxStaff?: number;
  activeStaffCount?: number;
  availablePlans?: AvailableSystemPlan[];
  socials?: Partial<ClinicSocials>;
  modules?: Partial<ClinicModulesState>;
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
  smartMultiBooking: false,
};
