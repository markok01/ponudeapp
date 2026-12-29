"use client";

import Link from "next/link";
import { DeleteOrganizationRow } from "@/components/settings/delete-organization-row";
import { OrgActivity, OrgExportRow } from "@/components/settings/org-trust-rows";
import { SectionHead, SettingRow } from "@/components/settings/settings-ui";
import { Button } from "@/components/ui/button";
import { useTranslations } from "@/lib/i18n/locale-provider";

export function DataSection({ plan }: { plan: string | null }) {
  const t = useTranslations();
  return (
    <div>
      <SectionHead title={t("settings.sectionData")} text={t("settings.dataHelp")} />
      <SettingRow title={t("billing.title")} text={plan ?? t("billing.subtitle")}>
        <Button asChild variant="outline" className="w-full @xl:w-auto">
          <Link href="/settings/billing">{t("billing.goToBilling")}</Link>
        </Button>
      </SettingRow>
      <OrgExportRow />
      <OrgActivity />
      <DeleteOrganizationRow />
    </div>
  );
}
