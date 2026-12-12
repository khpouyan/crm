"use client"

export function DashboardScrollStyle() {
  return (
    <style>{`
      .dashboard-scroll-area {
        scrollbar-width: thin !important;
        scrollbar-color: color-mix(in srgb, var(--primary) 22%, var(--border)) transparent !important;
      }

      .dashboard-scroll-area:hover {
        scrollbar-color: color-mix(in srgb, var(--primary) 34%, var(--border)) transparent !important;
      }

      .dashboard-scroll-area::-webkit-scrollbar {
        width: 7px !important;
        height: 7px !important;
      }

      .dashboard-scroll-area::-webkit-scrollbar-track {
        background: transparent !important;
      }

      .dashboard-scroll-area::-webkit-scrollbar-thumb {
        background-color: color-mix(in srgb, var(--primary) 22%, transparent) !important;
        border: 2px solid transparent !important;
        background-clip: content-box !important;
        border-radius: 9999px !important;
      }

      .dashboard-scroll-area:hover::-webkit-scrollbar-thumb {
        background-color: color-mix(in srgb, var(--primary) 34%, transparent) !important;
      }
    `}</style>
  )
}
