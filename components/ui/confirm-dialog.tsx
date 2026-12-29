"use client";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { HoldDeleteButton } from "@/components/ui/action-buttons";
import { StatusMark } from "@/components/ui/status-mark";
import { useTranslations } from "@/lib/i18n/locale-provider";

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Potvrda se drži. Tada `onConfirm` baca grešku ako posao ne uspe, a prozor se sam zatvara. */
  destructive?: boolean;
  /** Natpis i potvrda na dugmetu koje se drži. */
  holdLabel?: string;
  doneLabel?: string;
  loading?: boolean;
  onConfirm: () => unknown;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel,
  destructive = false,
  holdLabel,
  doneLabel,
  loading = false,
  onConfirm,
}: ConfirmDialogProps) {
  const t = useTranslations();
  const confirm = confirmLabel ?? t("common.confirm");
  const cancel = cancelLabel ?? t("common.cancel");

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div>{description}</div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={loading}>{cancel}</AlertDialogCancel>
          {destructive ? (
            <HoldDeleteButton
              confirmedLabel={doneLabel ?? t("buttons.deleted")}
              onConfirm={onConfirm}
              onSettled={() => onOpenChange(false)}
            >
              {holdLabel}
            </HoldDeleteButton>
          ) : (
            <AlertDialogAction
              disabled={loading}
              onClick={(e) => {
                e.preventDefault();
                onConfirm();
              }}
            >
              {loading ? <StatusMark status="running" size={16} /> : null}
              {confirm}
            </AlertDialogAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
