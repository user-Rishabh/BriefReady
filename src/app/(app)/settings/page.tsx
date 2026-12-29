import type { Metadata } from "next";

import { AppPage } from "@/components/layout/app-page";
import { PageHeader } from "@/components/layout/page-header";
import { SettingsPanel } from "@/components/settings/settings-panel";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <AppPage narrow>
      <PageHeader title="Settings" description="Check the analysis service and manage your saved data." />
      <SettingsPanel />
    </AppPage>
  );
}
