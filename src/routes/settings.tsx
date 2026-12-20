import { createFileRoute } from "@tanstack/react-router";
import { AccountSettings } from "@/components/lifeos/AccountSettings";
import { DataSettings } from "@/components/lifeos/DataSettings";
import { PageHeader } from "@/components/lifeos/Panel";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "Settings — Life OS" },
      { name: "description", content: "Backup, import, habits, projects, and workspace controls." },
      { property: "og:title", content: "Settings — Life OS" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Settings" description="مدیریت داده واقعی، عادت‌ها، پروژه‌ها و پشتیبان‌گیری." />
      <AccountSettings />
      <DataSettings />
    </div>
  );
}