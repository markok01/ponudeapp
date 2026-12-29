"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FileUp, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { errorText } from "@/lib/client-api";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { showDone, StatusMark, type StatusMarkStatus } from "@/components/ui/status-mark";
import { FileDrop } from "@/components/upload/file-drop";
import { ImportChanges, type ImportPreview } from "@/components/upload/import-changes";
import { readReply } from "@/lib/client-files";
import { normalizeCurrency } from "@/lib/currency";
import { useTranslations } from "@/lib/i18n/locale-provider";
import type { PriceListRecord } from "@/types";
import { formatDate } from "@/utils/format";
import "@/components/upload/upload.css";

type ImportMode = "merge" | "replace";

export default function UploadPage() {
  const t = useTranslations();
  const router = useRouter();

  const [lists, setLists] = useState<PriceListRecord[] | null>(null);
  const [priceListId, setPriceListId] = useState<number | null>(null);
  const [mode, setMode] = useState<ImportMode>("merge");
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [importTask, setImportTask] = useState<StatusMarkStatus | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [rollbackOpen, setRollbackOpen] = useState(false);
  const [rollingBack, setRollingBack] = useState(false);
  const [rolledBack, setRolledBack] = useState(false);
  /** Samo poslednji pregled sme da se prikaže, ako se fajl promeni dok prethodni traje. */
  const previewRun = useRef(0);

  const selected = lists?.find((l) => l.id === priceListId) ?? null;

  useEffect(() => {
    let alive = true;
    fetch("/api/price-lists", { credentials: "include" })
      .then(async (res) => {
        const data = (await res.json()) as PriceListRecord[];
        if (!res.ok || !Array.isArray(data)) throw new Error();
        if (!alive) return;
        setLists(data);
        setPriceListId(data.find((l) => l.active)?.id ?? data[0]?.id ?? null);
      })
      .catch(() => {
        if (alive) toast.error(t("lists.loadFailed"));
      });
    return () => {
      alive = false;
    };
  }, [t]);

  async function handlePreview(file: File, listId: number | null) {
    const run = ++previewRun.current;
    setPreview(null);
    setPreviewError(null);
    setImportTask(null);
    if (!listId) return;

    const formData = new FormData();
    formData.append("file", file);
    formData.append("priceListId", String(listId));

    setPreviewing(true);
    try {
      const res = await fetch("/api/upload/preview", { method: "POST", body: formData });
      const data = await readReply(res);
      if (!res.ok) throw new Error(data.error);
      if (run === previewRun.current) setPreview(data);
    } catch (error) {
      if (run === previewRun.current) setPreviewError(errorText(error, t("upload.previewFailed")));
    } finally {
      if (run === previewRun.current) setPreviewing(false);
    }
  }

  function pickFile(file: File) {
    if (!/\.(pdf|xlsx)$/i.test(file.name)) {
      toast.error(t("upload.wrongType"));
      return;
    }
    setImportFile(file);
    void handlePreview(file, priceListId);
  }

  function pickList(id: number) {
    setPriceListId(id);
    if (importFile) void handlePreview(importFile, id);
  }

  function appendTarget(formData: FormData) {
    if (priceListId) formData.append("priceListId", String(priceListId));
    formData.append("mode", mode);
  }

  async function handleImport(e: React.FormEvent) {
    e.preventDefault();
    if (!importFile) {
      toast.error(t("upload.selectExcel"));
      return;
    }
    if (!priceListId) {
      toast.error(t("upload.noList"));
      return;
    }

    const formData = new FormData();
    formData.append("file", importFile);
    appendTarget(formData);

    setImporting(true);
    setImportTask("running");
    try {
      const res = await fetch("/api/upload", { method: "POST", body: formData });
      const data = await readReply(res);
      if (res.status === 402) {
        setImportTask("failed");
        toast.error(data.error ?? t("billing.trialExpired"));
        router.push("/settings/billing");
        return;
      }
      if (!res.ok) throw new Error(data.error);

      setImportTask("done");
      const total = data.inserted + data.updated;
      const skipped = data.skipped ?? 0;
      if (skipped > 0) {
        toast.success(
          t("upload.importSuccessWithSkipped", {
            total,
            parsed: data.rowCount ?? total,
            skipped,
            removed: data.removedOld ?? 0,
          }),
        );
      } else if (mode === "replace") {
        toast.success(
          t("upload.importSuccessReplace", {
            total,
            parsed: data.rowCount ?? total,
            removed: data.removedOld ?? 0,
          }),
        );
      } else {
        toast.success(
          t("upload.importSuccessMerge", {
            total,
            inserted: data.inserted ?? 0,
            updated: data.updated ?? 0,
            parsed: data.rowCount ?? total,
          }),
        );
      }
      await showDone();
      setImportFile(null);
      setPreview(null);
      router.push("/products");
    } catch (error) {
      setImportTask("failed");
      toast.error(errorText(error, t("upload.importFailed")));
    } finally {
      setImporting(false);
    }
  }

  async function confirmRollback() {
    if (!priceListId) return;
    setRollingBack(true);
    try {
      const res = await fetch(`/api/price-lists/${priceListId}/rollback`, {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success(data.message ?? t("upload.rollbackSuccess"));
    } catch (error) {
      toast.error(errorText(error, t("upload.rollbackFailed")));
      throw error;
    } finally {
      setRollingBack(false);
    }
  }

  const hasFile = importFile !== null;

  return (
    <DashboardShell title={t("upload.title")} description={t("upload.description")}>
      <form onSubmit={handleImport} className="up">
        <section className="up-panel up-main">
          <FileDrop file={importFile} disabled={importing || !priceListId} onPick={pickFile} />
          {hasFile && previewing ? (
            <div className="grid flex-1 place-items-center py-16">
              <StatusMark status="running" size={22} label={t("upload.reading")} />
            </div>
          ) : null}
          {hasFile && previewError ? (
            <div role="alert" className="grid flex-1 place-content-center justify-items-center py-12 text-center">
              <StatusMark status="failed" size={28} />
              <p className="mt-3 max-w-md px-4 text-sm">{previewError}</p>
              <Button
                type="button"
                variant="outline"
                className="mt-4"
                onClick={() => void handlePreview(importFile, priceListId)}
              >
                {t("upload.retry")}
              </Button>
            </div>
          ) : null}
          {preview ? (
            <ImportChanges
              preview={preview}
              replacing={mode === "replace"}
              currency={normalizeCurrency(selected?.currency)}
            />
          ) : null}
        </section>

        <section className="up-panel up-side">
          <Label htmlFor="target-list">{t("upload.targetList")}</Label>
          {lists?.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">
              {t("upload.noList")}{" "}
              <Link
                href="/products"
                className="font-medium text-foreground underline underline-offset-2"
              >
                {t("nav.products")}
              </Link>
            </p>
          ) : (
            <div className="mt-2">
              <Select
                value={priceListId ? String(priceListId) : ""}
                disabled={importing || !lists}
                /* Select javi i praznu vrednost kad se spisak tek učita. */
                onValueChange={(v) => v && pickList(Number(v))}
              >
                <SelectTrigger id="target-list">
                  <SelectValue placeholder={t("lists.select")} />
                </SelectTrigger>
                <SelectContent>
                  {(lists ?? []).map((list) => (
                    <SelectItem key={list.id} value={String(list.id)}>
                      {list.name}
                      {list.active ? ` · ${t("lists.activeBadge")}` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <fieldset disabled={importing} className="mt-5">
            <legend className="mb-2 text-sm font-medium">{t("upload.mode")}</legend>
            <div className="grid gap-2">
              {(["merge", "replace"] as const).map((key) => (
                <label
                  key={key}
                  className="ui-choice flex cursor-pointer items-start gap-3 text-sm"
                >
                  <input
                    type="radio"
                    name="import-mode"
                    className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
                    checked={mode === key}
                    onChange={() => setMode(key)}
                  />
                  <span>
                    <span className="block font-medium">
                      {t(key === "merge" ? "upload.modeMerge" : "upload.modeReplace")}
                    </span>
                    <span className="mt-0.5 block text-[13px] leading-5 text-muted-foreground">
                      {t(key === "merge" ? "upload.modeMergeHint" : "upload.modeReplaceHint")}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <Button
            type="submit"
            className="mt-5 w-full"
            disabled={importing || previewing || !!previewError || !importFile || !priceListId}
          >
            <FileUp className="h-4 w-4" />
            {t("upload.importDb")}
          </Button>
          {importTask && importFile ? (
            <div className="mt-3 min-w-0">
              <StatusMark
                status={importTask}
                size={20}
                label={t("upload.taskImport", { file: importFile.name })}
              />
            </div>
          ) : (
            <p className="mt-2 text-center text-xs text-muted-foreground">
              {t("upload.previewNote")}
            </p>
          )}

          {selected?.file_name || selected?.has_snapshot ? (
            <div className="mt-5 border-t border-border pt-4 lg:mt-auto">
              <h2 className="text-sm font-medium">{t("upload.lastImport")}</h2>
              <p className="mt-0.5 break-words text-[13px] leading-5 text-muted-foreground">
                {selected.file_name ? `${selected.file_name}, ` : ""}
                {formatDate(selected.uploaded_at)}
              </p>
              {selected.has_snapshot ? (
                <Button
                  type="button"
                  variant="outline"
                  className="mt-3 w-full"
                  disabled={importing}
                  onClick={() => setRollbackOpen(true)}
                >
                  <RotateCcw className="h-4 w-4" />
                  {t("upload.rollback")}
                </Button>
              ) : null}
            </div>
          ) : null}
        </section>
      </form>

      <ConfirmDialog
        open={rollbackOpen}
        onOpenChange={(open) => {
          if (open) return;
          setRollbackOpen(false);
          if (rolledBack) router.push("/products");
        }}
        title={t("upload.rollbackTitle")}
        description={
          selected ? t("upload.rollbackBody", { name: selected.name }) : null
        }
        holdLabel={t("buttons.holdRestore")}
        doneLabel={t("buttons.restored")}
        destructive
        loading={rollingBack}
        onConfirm={async () => {
          await confirmRollback();
          setRolledBack(true);
        }}
      />
    </DashboardShell>
  );
}
