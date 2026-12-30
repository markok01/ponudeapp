import { Suspense } from "react";
import SettingsClient from "./settings-client";
import { SettingsSkeleton } from "@/components/ui/page-skeletons";

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <SettingsSkeleton />
      }
    >
      <SettingsClient />
    </Suspense>
  );
}
