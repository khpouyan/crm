import { StatsCards } from "@/components/admin-dashboard/dashboard/stats-cards";
import { ServerStatusCard } from "@/components/admin-dashboard/dashboard/server-status-card";
import { SmsPanelCard } from "@/components/admin-dashboard/dashboard/sms-panel-card";
import { CloudStorageCard } from "@/components/admin-dashboard/dashboard/cloud-storage-card";
import { ClinicsDistributionCard } from "@/components/admin-dashboard/dashboard/clinics-distribution-card";
import { TicketsStatusCard } from "@/components/admin-dashboard/dashboard/tickets-status-card";

export default function DashboardPage() {
  return (
    <div className="flex flex-col gap-6">
      <StatsCards />
      <ServerStatusCard />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <SmsPanelCard />
        <CloudStorageCard />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ClinicsDistributionCard />
        <TicketsStatusCard />
      </div>
    </div>
  )
}