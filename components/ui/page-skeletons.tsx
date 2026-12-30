"use client";

import { DashboardShell } from "@/components/layout/dashboard-shell";
import { Bone, BoneRows, boneWidth, Shimmer } from "@/components/ui/skeleton";
import { useTranslations } from "@/lib/i18n/locale-provider";
import { cn } from "@/lib/utils";

/** Lista ponuda: dan, pa redovi sa kupcem, statusom i iznosom. */
export function QuotesSkeleton() {
  const t = useTranslations();
  return (
    <Shimmer label={t("common.loading")}>
      <Bone className="mx-3 mb-3 mt-4 h-3 w-16" />
      <BoneRows
        count={9}
        className="flex h-[68px] items-center gap-4 px-3 md:h-[52px]"
      >
        {(i) => (
          <>
            <div className="min-w-0 flex-1 space-y-2.5">
              <Bone className={cn("h-3.5", boneWidth(i))} />
              <Bone className="h-3 w-32 md:hidden" />
            </div>
            <Bone className="h-3 w-24 max-lg:hidden" />
            <Bone className="h-3 w-16 max-md:hidden" />
            <Bone className="h-3 w-9 max-md:hidden" />
            <Bone className="h-3.5 w-24 md:mr-11" />
          </>
        )}
      </BoneRows>
    </Shimmer>
  );
}

/** Red sa nazivom i sitnim redom ispod: kupci, članovi. */
export function PeopleSkeleton({ count = 10, className }: { count?: number; className?: string }) {
  const t = useTranslations();
  return (
    <Shimmer label={t("common.loading")} className={className}>
      <BoneRows count={count} className="flex min-h-[60px] items-center gap-4 py-2 pl-3 pr-2">
        {(i) => (
          <>
            <div className="min-w-0 flex-1 space-y-2">
              <Bone className={cn("h-3.5 max-w-[22rem]", boneWidth(i))} />
              <Bone className={cn("h-3 max-w-[30rem]", boneWidth(i + 2))} />
            </div>
            <Bone className="h-3 w-20 max-sm:hidden" />
            <Bone className="h-8 w-16 rounded-[10px]" />
          </>
        )}
      </BoneRows>
    </Shimmer>
  );
}

/** Proizvodi: traka brenda, pa redovi sa šifrom, nazivom i cenom. */
export function ProductsSkeleton({ count = 11, className }: { count?: number; className?: string }) {
  const t = useTranslations();
  return (
    <Shimmer label={t("common.loading")} className={className}>
      <Bone className="mb-1 h-9 rounded-xl" />
      <BoneRows count={count} className="flex h-12 items-center gap-4 px-3">
        {(i) => (
          <>
            <Bone className="h-3 w-12 max-sm:hidden" />
            <div className="min-w-0 flex-1">
              <Bone className={cn("h-3.5", boneWidth(i))} />
            </div>
            <Bone className="h-3.5 w-16" />
            <Bone className="h-3 w-8" />
          </>
        )}
      </BoneRows>
    </Shimmer>
  );
}

/** „Traži pažnju“ na početnoj. */
export function AttentionSkeleton() {
  const t = useTranslations();
  return (
    <Shimmer label={t("common.loading")} className="mt-3">
      <BoneRows count={3} className="flex min-h-[52px] items-center gap-3 px-3">
        {(i) => (
          <>
            <Bone className="h-2 w-2 rounded-full" />
            <div className="min-w-0 flex-1 space-y-2">
              <Bone className={cn("h-3.5 max-w-56", boneWidth(i))} />
              <Bone className="h-3 w-32" />
            </div>
            <Bone className="h-3 w-14" />
          </>
        )}
      </BoneRows>
    </Shimmer>
  );
}

/** Gotova ponuda: tri polja statusa, pa stavke. */
export function QuoteDetailSkeleton() {
  const t = useTranslations();
  return (
    <DashboardShell title={t("quotes.detailTitle")} description={t("common.loading")}>
      <div className="ui-card rounded-xl border border-border bg-card p-[7px]">
        <Shimmer label={t("quotes.loadingQuote")}>
          <div className="grid grid-cols-3 gap-1 sm:gap-2">
            <Bone className="h-11 rounded-xl sm:h-14" />
            <Bone className="h-11 rounded-xl sm:h-14" />
            <Bone className="h-11 rounded-xl sm:h-14" />
          </div>
          <Bone className="mb-3 ml-3 mt-5 h-4 w-32" />
          <BoneRows count={8} className="flex h-12 items-center gap-4 px-3">
            {(i) => (
              <>
                <Bone className="h-3 w-12 max-sm:hidden" />
                <div className="min-w-0 flex-1">
                  <Bone className={cn("h-3.5", boneWidth(i))} />
                </div>
                <Bone className="h-3 w-16 max-sm:hidden" />
                <Bone className="h-3 w-10" />
                <Bone className="h-3.5 w-20" />
              </>
            )}
          </BoneRows>
          <div className="mt-2 flex items-end justify-between border-t border-border px-3 pb-2 pt-4">
            <Bone className="h-4 w-24" />
            <Bone className="h-6 w-36" />
          </div>
        </Shimmer>
      </div>
    </DashboardShell>
  );
}

/** Podešavanja: spisak celina levo, polja desno. */
export function SettingsSkeleton() {
  const t = useTranslations();
  return (
    <DashboardShell title={t("settings.title")}>
      <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_340px] min-[87.5rem]:grid-cols-[minmax(0,1fr)_452px]">
        <div className="rounded-xl border border-border bg-card shadow-[var(--shadow-card)]">
          <Shimmer label={t("common.loading")} className="xl:min-h-[660px]">
            <div className="flex">
              <div className="w-52 shrink-0 p-3 max-xl:hidden">
                <BoneRows count={5} className="flex h-[60px] flex-col justify-center gap-2 px-3">
                  {(i) => (
                    <>
                      <Bone className={cn("h-3.5", boneWidth(i))} />
                      <Bone className="h-3 w-24" />
                    </>
                  )}
                </BoneRows>
              </div>
              <div className="min-w-0 flex-1 p-4 sm:px-6 sm:py-5">
                <Bone className="h-5 w-36" />
                <Bone className="mt-3 h-3 w-[70%]" />
                <div className="mt-7 grid gap-y-5">
                  <BoneRows count={6}>
                    {() => (
                      <>
                        <Bone className="mb-2 h-3 w-20" />
                        <Bone className="h-11 rounded-xl" />
                      </>
                    )}
                  </BoneRows>
                </div>
              </div>
            </div>
          </Shimmer>
        </div>
        <div className="rounded-xl border border-border bg-card shadow-[var(--shadow-card)] max-xl:hidden xl:h-[480px]">
          <Shimmer label={t("common.loading")} className="h-full p-6">
            <div className="flex justify-between">
              <Bone className="h-10 w-10" />
              <Bone className="h-5 w-28" />
            </div>
            <Bone className="mt-20 h-3 w-24" />
            <div className="mt-6 space-y-4">
              <Bone className="h-4 w-full" />
              <Bone className="h-4 w-full" />
              <Bone className="h-4 w-full" />
              <Bone className="h-4 w-full" />
            </div>
            <Bone className="ml-auto mt-8 h-6 w-32" />
          </Shimmer>
        </div>
      </div>
    </DashboardShell>
  );
}

/** Nova ponuda pre nego što se strana pokrene: cenovnik levo, stavke desno. */
export function WorkspaceSkeleton() {
  const t = useTranslations();
  return (
    <DashboardShell variant="workspace">
      <Shimmer label={t("common.loading")} className="min-h-0 flex-1 overflow-hidden">
        <Bone className="h-8 w-64 max-w-[60%] max-sm:ml-14" />
        <div className="mt-4 flex gap-2">
          <Bone className="h-11 w-36 rounded-xl" />
          <Bone className="h-11 w-32 rounded-xl" />
        </div>
        <div className="mt-3 rounded-xl border border-border bg-card p-3">
          <Bone className="mb-3 h-11 rounded-xl" />
          <BoneRows count={14} className="flex h-12 items-center gap-4 px-3">
            {(i) => (
              <>
                <div className="min-w-0 flex-1">
                  <Bone className={cn("h-3.5", boneWidth(i))} />
                </div>
                <Bone className="h-3.5 w-16" />
              </>
            )}
          </BoneRows>
        </div>
      </Shimmer>
    </DashboardShell>
  );
}
