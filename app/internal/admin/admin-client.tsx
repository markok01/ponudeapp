"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { errorText } from "@/lib/client-api";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { StatusMark } from "@/components/ui/status-mark";
import { useTranslations } from "@/lib/i18n/locale-provider";
import type { OrgPlan, OrgStatus } from "@/services/organizations";

type OrgRow = {
  id: number;
  name: string;
  slug: string;
  plan: OrgPlan;
  status: OrgStatus;
  trial_ends_at: string | null;
  user_count: number;
  created_at: string;
};

export default function InternalAdminClient() {
  const t = useTranslations();
  const [orgs, setOrgs] = useState<OrgRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [pending, setPending] = useState<OrgRow | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/internal/admin/orgs", {
      cache: "no-store",
      credentials: "include",
    });
    if (res.status === 401 || res.status === 403) {
      setForbidden(true);
      setOrgs([]);
      return;
    }
    const data = (await res.json()) as { orgs?: OrgRow[]; error?: string };
    if (!res.ok) throw new Error(data.error ?? t("internal.loadFailed"));
    setForbidden(false);
    setOrgs(data.orgs ?? []);
  }, [t]);

  useEffect(() => {
    void load()
      .catch((error) => {
        toast.error(errorText(error, t("internal.loadFailed")));
      })
      .finally(() => setLoading(false));
  }, [load, t]);

  async function applyStatus(org: OrgRow, status: "active" | "suspended") {
    setBusy(true);
    try {
      const res = await fetch(`/api/internal/admin/orgs/${org.id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? t("internal.actionFailed"));
      toast.success(status === "suspended" ? t("internal.suspended") : t("internal.activated"));
      await load();
      // Suspenziju zatvara prozor sam, kad pokaže da je gotovo.
      if (status === "active") setPending(null);
    } catch (error) {
      toast.error(errorText(error, t("internal.actionFailed")));
      if (status === "suspended") throw error;
      setPending(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="dashboard-bg min-h-[100dvh] p-3">
      <div className="mx-auto max-w-6xl space-y-3">
        <div className="flex items-start justify-between gap-3 pl-2">
          <div>
            <h1 className="text-[23px] font-semibold leading-10 tracking-[-0.03em] sm:text-[30px]">{t("internal.title")}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{t("internal.subtitle")}</p>
          </div>
          <ThemeToggle />
        </div>
        {loading ? (
          <div className="flex min-h-[40vh] items-center justify-center">
            <StatusMark status="running" size={24} className="text-muted-foreground" />
          </div>
        ) : forbidden ? (
          <p className="text-sm text-muted-foreground">{t("internal.forbidden")}</p>
        ) : (
          <>
            <p className="text-xs text-muted-foreground">{t("internal.impersonateOff")}</p>
            {orgs.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("internal.empty")}</p>
            ) : (
              <Card className="p-2">
                <Table className="min-w-[640px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("internal.org")}</TableHead>
                      <TableHead>{t("internal.plan")}</TableHead>
                      <TableHead>{t("internal.status")}</TableHead>
                      <TableHead>{t("internal.users")}</TableHead>
                      <TableHead>{t("internal.trialEnds")}</TableHead>
                      <TableHead />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {orgs.map((org) => (
                      <TableRow key={org.id}>
                        <TableCell>
                          <div className="font-medium">{org.name}</div>
                          <div className="text-xs text-muted-foreground">
                            #{org.id} · {org.slug}
                          </div>
                        </TableCell>
                        <TableCell>{org.plan}</TableCell>
                        <TableCell>{org.status}</TableCell>
                        <TableCell>{org.user_count}</TableCell>
                        <TableCell className="text-muted-foreground">
                          {org.trial_ends_at ? org.trial_ends_at.slice(0, 10) : "—"}
                        </TableCell>
                        <TableCell className="text-right">
                          {org.status === "suspended" ? (
                            <Button
                              type="button"
                              variant="outline"
                              disabled={busy}
                              onClick={() => setPending(org)}
                            >
                              {t("internal.unsuspend")}
                            </Button>
                          ) : (
                            <Button
                              type="button"
                              variant="destructive"
                              disabled={busy}
                              onClick={() => setPending(org)}
                            >
                              {t("internal.suspend")}
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Card>
            )}
          </>
        )}
      </div>

      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open) setPending(null);
        }}
        title={
          pending?.status === "suspended"
            ? t("internal.unsuspend")
            : t("internal.suspend")
        }
        description={pending ? `${pending.name} (#${pending.id})` : ""}
        destructive={pending?.status !== "suspended"}
        loading={busy}
        holdLabel={t("buttons.holdSuspend")}
        doneLabel={t("buttons.suspended")}
        onConfirm={() => {
          if (!pending) return;
          return applyStatus(
            pending,
            pending.status === "suspended" ? "active" : "suspended",
          );
        }}
      />
    </div>
  );
}
