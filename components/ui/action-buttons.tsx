"use client";

/**
 * Dugmad aplikacije sa natpisima na jeziku korisnika:
 * čuvanje, slanje i brisanje.
 * Preuzimanje je u components/ui/download-file-button.tsx.
 * Završavanje nove ponude je u components/quotes/finish-quote-button.tsx.
 */
import type { ComponentProps } from "react";
import { Save, Trash2 } from "lucide-react";
import { FoldSend } from "@/components/fold-send";
import { FuseButton } from "@/components/fuse-button";
import { HoldToConfirm } from "@/components/hold-to-confirm";
import { toast } from "sonner";
import { useTranslations } from "@/lib/i18n/locale-provider";

/** Čuva odmah i daje nekoliko sekundi da se poništi. */
export function SaveButton(props: ComponentProps<typeof FuseButton>) {
  const t = useTranslations();
  return (
    <FuseButton
      icon={<Save className="h-4 w-4" />}
      doneLabel={t("buttons.saved")}
      undoLabel={t("common.undo")}
      resetAfter={1100}
      {...props}
    >
      {props.children ?? t("common.save")}
    </FuseButton>
  );
}

export function SendButton(props: ComponentProps<typeof FoldSend>) {
  const t = useTranslations();
  return (
    <FoldSend
      pendingLabel={t("buttons.sending")}
      successLabel={t("buttons.sent")}
      retryLabel={t("buttons.retry")}
      failedLabel={t("buttons.sendFailed")}
      height={44}
      radius={12}
      {...props}
    />
  );
}

export function HoldDeleteButton(props: ComponentProps<typeof HoldToConfirm>) {
  const t = useTranslations();
  return (
    <HoldToConfirm
      confirmedLabel={t("buttons.deleted")}
      resetAfter={900}
      onShortPress={() => toast.message(t("buttons.holdHint"), { id: "hold-hint" })}
      {...(props.iconOnly
        ? { icon: <Trash2 className="h-4 w-4" />, duration: 600, resetAfter: 350 }
        : null)}
      {...props}
    >
      {props.children ?? t("buttons.holdDelete")}
    </HoldToConfirm>
  );
}
