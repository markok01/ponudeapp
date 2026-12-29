"use client";

import { Card } from "@/components/ui/card";
import { PublicShell } from "@/components/marketing/public-shell";

export function LegalDocument({
  title,
  updated,
  sections,
}: {
  title: string;
  updated: string;
  sections: { heading: string; body: string }[];
}) {
  return (
    <PublicShell>
      <article className="mx-auto w-full max-w-[880px] px-3 py-10">
        <h1 className="pl-2 text-[34px] font-semibold leading-tight tracking-[-0.03em]">{title}</h1>
        <p className="mt-2 pl-2 text-sm text-muted-foreground">{updated}</p>
        <Card className="mt-6 space-y-8 p-5 sm:p-9">
          {sections.map((section) => (
            <section key={section.heading}>
              <h2 className="text-lg font-semibold">{section.heading}</h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                {section.body}
              </p>
            </section>
          ))}
        </Card>
      </article>
    </PublicShell>
  );
}
