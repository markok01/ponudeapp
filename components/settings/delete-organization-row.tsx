"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { errorText } from "@/lib/client-api";
import { SettingRow } from "@/components/settings/settings-ui";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTranslations } from "@/lib/i18n/locale-provider";

export function DeleteOrganizationRow() {
  const t = useTranslations();
  const [isOwner, setIsOwner] = useState(false);
  const [orgName, setOrgName] = useState("");
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store", credentials: "include" })
      .then((r) => r.json())
      .then((d: { user?: { role?: string }; organization?: { name?: string } }) => {
        setIsOwner(d.user?.role === "owner");
        setOrgName(d.organization?.name ?? "");
      })
      .catch(() => undefined);
  }, []);

  if (!isOwner) return null;

  async function confirmDelete() {
    if (typed.trim().toLowerCase() !== orgName.trim().toLowerCase()) {
      toast.error(t("danger.mismatch"));
      throw new Error("mismatch");
    }
    setBusy(true);
    try {
      const res = await fetch("/api/org", {
        method: "DELETE",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmName: typed }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? t("danger.failed"));
      toast.success(t("danger.deleted"));
      window.location.assign("/");
    } catch (error) {
      toast.error(errorText(error, t("danger.failed")));
      throw error;
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <SettingRow
        title={<span className="text-destructive">{t("danger.title")}</span>}
        text={t("danger.help")}
      >
        <Button
          type="button"
          variant="destructive"
          className="w-full @xl:w-auto"
          onClick={() => setOpen(true)}
        >
          {t("danger.button")}
        </Button>
      </SettingRow>

      <ConfirmDialog
        open={open}
        onOpenChange={(next) => {
          if (!next) {
            setOpen(false);
            setTyped("");
          }
        }}
        title={t("danger.confirmTitle")}
        description={
          <div className="space-y-3">
            <p>{t("danger.confirmBody", { name: orgName })}</p>
            <div className="space-y-2">
              <Label htmlFor="delete-org-name">{t("danger.confirmLabel")}</Label>
              <Input
                id="delete-org-name"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                autoComplete="off"
              />
            </div>
          </div>
        }
        destructive
        loading={busy}
        onConfirm={confirmDelete}
      />
    </>
  );
}
