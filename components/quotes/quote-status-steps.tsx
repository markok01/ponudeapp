"use client";

import { Check, Clock, X } from "lucide-react";
import { InfoHint } from "@/components/ui/info-hint";
import { useTranslations } from "@/lib/i18n/locale-provider";
import { quoteDisplayStatus } from "@/lib/quote-status";
import type { Quote } from "@/types";
import { formatDate, formatDay } from "@/utils/format";

const MARK = { ink: Check, accepted: Check, rejected: X, expired: Clock };

/** Dokle je ponuda stigla: nacrt, poslata, pa odgovor kupca. */
export function QuoteStatusSteps({ quote }: { quote: Quote }) {
  const t = useTranslations();
  const status = quoteDisplayStatus(quote);
  const answer =
    status === "accepted" || status === "rejected" || status === "expired" ? status : null;
  const current = status === "draft" ? 0 : answer ? 2 : 1;

  const steps: { title: string; short?: string; note: string }[] = [
    {
      title: t("quotes.status.draft"),
      note: t("quotes.stepCreated", { date: formatDate(quote.created_at) }),
    },
    {
      title: t("quotes.status.sent"),
      note: t(current ? "quotes.stepLocked" : "quotes.stepNotSent"),
    },
    {
      title: answer ? t(`quotes.status.${answer}`) : t("quotes.stepAnswer"),
      short: answer ? undefined : t("quotes.stepAnswerShort"),
      note: answer
        ? answer === "expired" && quote.valid_until
          ? t("quotes.stepExpired", { date: formatDay(quote.valid_until) })
          : t(answer === "accepted" ? "quotes.stepAccepted" : "quotes.stepRejected")
        : t(current ? "quotes.stepWaiting" : "quotes.stepAnswerHint"),
    },
  ];

  return (
    <ol className="qd-steps" aria-label={t("quotes.statusLabel")}>
      {steps.map((step, index) => {
        const reached = index <= current;
        const tone = !reached ? undefined : index === 2 && answer ? answer : "ink";
        const Icon = tone ? MARK[tone] : null;
        return (
          <li
            key={index}
            className="qd-step"
            data-reached={reached || undefined}
            data-current={index === current || undefined}
            aria-current={index === current ? "step" : undefined}
          >
            <span key={tone} className={tone ? "qd-step__mark ui-tile--pop" : "qd-step__mark"} data-tone={tone}>
              {Icon ? <Icon className="h-3 w-3" strokeWidth={3} aria-hidden /> : null}
            </span>
            <span className="min-w-0 sm:flex-1">
              {step.short ? <span className="block truncate sm:hidden">{step.short}</span> : null}
              <span className={step.short ? "block truncate max-sm:hidden" : "block truncate"}>
                {step.title}
              </span>
              <span className="qd-step__note">{step.note}</span>
            </span>
            {index === current ? (
              <span className="max-sm:hidden">
                <InfoHint side="bottom" text={t("help.quoteStatus")} label={t("help.aria")} />
              </span>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
