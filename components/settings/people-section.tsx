"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Copy, LogOut, Monitor, RotateCw, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { errorText } from "@/lib/client-api";
import { SectionHead, SettingRow } from "@/components/settings/settings-ui";
import type { Team, TeamLogin, TeamSession, TeamUser } from "@/components/settings/use-team";
import { HoldDeleteButton, SendButton } from "@/components/ui/action-buttons";
import { Button } from "@/components/ui/button";
import { InfoHint } from "@/components/ui/info-hint";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RowGlide } from "@/components/ui/row-glide";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StatusMark } from "@/components/ui/status-mark";
import { Switch } from "@/components/ui/switch";
import { persistAppSettings } from "@/lib/app-settings";
import { useTranslations } from "@/lib/i18n/locale-provider";
import { formatSessionLocation } from "@/lib/session-client-info";
import { formatDate } from "@/utils/format";

const ROLE_LABELS: Record<string, string> = {
  owner: "settings.userRoleOwner",
  admin: "settings.userRoleAdmin",
};

const roleLabel = (role: string) => ROLE_LABELS[role] ?? "settings.userRoleUser";

async function send(url: string, init: RequestInit) {
  const res = await fetch(url, init);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data;
}

type PeopleSectionProps = {
  team: Team;
  membersCanLock: boolean;
  onMembersCanLockChange: (next: boolean) => void;
};

export function PeopleSection({
  team,
  membersCanLock,
  onMembersCanLockChange,
}: PeopleSectionProps) {
  const t = useTranslations();
  const router = useRouter();
  const { users, invites, logins, currentUserId, loading, reload } = team;
  const [form, setForm] = useState({ email: "", name: "", role: "user" as "admin" | "user" });
  const [revokingId, setRevokingId] = useState<number | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  /** Poziv je napravljen, ali mejl nije otišao: dugme ne sme da kaže „Poslato”. */
  const [mailFailed, setMailFailed] = useState(false);

  /** Poruka o grešci, pa greška dalje, da dugme pokaže da nije uspelo. */
  function fail(error: unknown): never {
    toast.error(errorText(error, t("common.error")));
    throw error;
  }

  async function copyInvite(link: string) {
    try {
      await navigator.clipboard.writeText(link);
      toast.success(
        t(/^https?:\/\/(localhost|127\.0\.0\.1)[:/]/.test(link)
          ? "settings.inviteCopiedLocal"
          : "settings.inviteCopied"),
      );
    } catch {
      /* Pregledač ne da pristup ostavi: link može ručno da se kopira. */
      window.prompt(t("settings.inviteCopy"), link);
    }
  }

  async function sendInvite() {
    try {
      const data = await send("/api/admin/invites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      setMailFailed(!data.delivered);
      if (data.delivered) {
        toast.success(t("settings.inviteSent", { email: data.email }));
      } else {
        toast.message(t("settings.inviteNoMail", { email: data.email }), {
          duration: 12000,
          action: {
            label: t("settings.inviteCopy"),
            onClick: () => void copyInvite(data.link),
          },
        });
      }
      setForm({ email: "", name: "", role: "user" });
      void reload();
    } catch (error) {
      fail(error);
    }
  }

  async function deactivate(id: number) {
    try {
      await send(`/api/admin/users?id=${id}`, { method: "DELETE" });
      toast.success(t("settings.accountDeactivated"));
    } catch (error) {
      fail(error);
    }
  }

  async function removeUser(id: number) {
    try {
      await send(`/api/admin/users?id=${id}&permanent=1`, { method: "DELETE" });
      toast.success(t("settings.accountDeleted"));
    } catch (error) {
      fail(error);
    }
  }

  async function revokeInvite(id: number) {
    try {
      await send(`/api/admin/invites?id=${id}`, { method: "DELETE" });
      toast.success(t("settings.inviteRevoked"));
    } catch (error) {
      fail(error);
    }
  }

  async function signOutEverywhere(user: TeamUser) {
    setRevokingId(user.id);
    try {
      const data = await send("/api/admin/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id }),
      });
      if (data.selfRevoked) {
        toast.success(t("settings.sessionsSelfRevoked"));
        router.replace("/login?reason=session_revoked");
        router.refresh();
        return;
      }
      toast.success(t("settings.sessionsRevoked", { email: user.email }));
      void reload();
    } catch (error) {
      toast.error(errorText(error, t("common.error")));
    } finally {
      setRevokingId(null);
    }
  }

  async function changeMembersCanLock(next: boolean) {
    onMembersCanLockChange(next);
    try {
      await persistAppSettings({ membersCanLockQuotes: next });
      toast.success(t("settings.membersCanLockSaved"));
    } catch {
      onMembersCanLockChange(!next);
      toast.error(t("settings.saveFailed"));
    }
  }

  return (
    <div>
      <SectionHead
        title={
          <>
            {t("settings.usersTitle")}
            <InfoHint side="bottom" text={t("settings.usersHelp")} label={t("help.aria")} />
          </>
        }
        text={t("settings.peopleHelp")}
        action={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="shrink-0"
            aria-label={t("settings.sessionsRefresh")}
            title={t("settings.sessionsRefresh")}
            disabled={refreshing}
            onClick={() => {
              setRefreshing(true);
              void reload().finally(() => setRefreshing(false));
            }}
          >
            {refreshing ? <StatusMark status="running" size={16} /> : <RotateCw className="h-4 w-4" />}
          </Button>
        }
      />

      <form
        onSubmit={(e) => e.preventDefault()}
        className="grid gap-2 @lg:grid-cols-2 @3xl:grid-cols-[minmax(0,1fr)_10rem_9rem_auto]"
      >
        <div className="@lg:max-@3xl:col-span-2">
          <Label htmlFor="admin-email" className="sr-only">
            {t("auth.email")}
          </Label>
          <Input
            id="admin-email"
            type="email"
            required
            placeholder={t("settings.inviteEmail")}
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
        </div>
        <div>
          <Label htmlFor="admin-name" className="sr-only">
            {t("settings.userName")}
          </Label>
          <Input
            id="admin-name"
            placeholder={t("settings.userName")}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </div>
        <Select
          value={form.role}
          onValueChange={(value) =>
            setForm({ ...form, role: value === "admin" ? "admin" : "user" })
          }
        >
          <SelectTrigger aria-label={t("settings.userRole")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="user">{t("settings.userRoleUser")}</SelectItem>
            <SelectItem value="admin">{t("settings.userRoleAdmin")}</SelectItem>
          </SelectContent>
        </Select>
        <SendButton
          type="submit"
          width={170}
          label={t("settings.sendInvite")}
          successLabel={t(mailFailed ? "settings.inviteMade" : "buttons.sent")}
          onSend={sendInvite}
        />
      </form>
      <p className="mt-2 text-[13px] text-muted-foreground">{t("settings.inviteHelp")}</p>

      {loading ? (
        <div className="flex justify-center py-12 text-muted-foreground">
          <StatusMark status="running" size={20} />
        </div>
      ) : (
        <RowGlide className="-mx-3 my-4" resetKey={users}>
          {users.map((user) => {
            const isMe = user.id === currentUserId;
            const login = logins?.find((row) => row.userId === user.id);
            const signedIn = (login?.activeSessionCount ?? 0) > 0;
            return (
              <PersonRow
                key={user.id}
                name={user.name || user.email}
                note={isMe ? t("settings.sessionsYou") : undefined}
                text={[
                  user.name ? user.email : null,
                  t(roleLabel(user.role)),
                  user.active ? null : t("settings.deactivated"),
                ]}
                devices={logins ? <Devices login={login} /> : null}
              >
                {signedIn || isMe ? (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={revokingId === user.id}
                    onClick={() => void signOutEverywhere(user)}
                  >
                    {revokingId === user.id ? (
                      <StatusMark status="running" size={16} />
                    ) : (
                      <LogOut className="h-4 w-4" />
                    )}
                    {t(isMe ? "settings.sessionsRevokeSelf" : "settings.sessionsRevokeAll")}
                  </Button>
                ) : null}
                {user.role !== "owner" && user.active ? (
                  <HoldDeleteButton
                    icon={null}
                    className="@max-lg:order-1 @max-lg:w-full"
                    confirmedLabel={t("buttons.deactivated")}
                    onConfirm={() => deactivate(user.id)}
                    onSettled={() => void reload()}
                  >
                    {t("buttons.holdDeactivate")}
                  </HoldDeleteButton>
                ) : null}
                {user.role !== "owner" ? (
                  <HoldDeleteButton
                    iconOnly
                    duration={1000}
                    label={`${t("buttons.holdRemove")}: ${user.email}`}
                    confirmedLabel={t("buttons.removed")}
                    onConfirm={() => removeUser(user.id)}
                    onSettled={() => void reload()}
                  />
                ) : null}
              </PersonRow>
            );
          })}
          {invites.map((invite) => (
            <PersonRow
              key={`invite-${invite.id}`}
              name={invite.email}
              text={[t(roleLabel(invite.role)), t("settings.invitePending")]}
            >
              {invite.link ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void copyInvite(invite.link!)}
                >
                  <Copy className="h-4 w-4" />
                  {t("settings.inviteCopy")}
                </Button>
              ) : null}
              <HoldDeleteButton
                icon={null}
                confirmedLabel={t("buttons.revoked")}
                onConfirm={() => revokeInvite(invite.id)}
                onSettled={() => void reload()}
              >
                {t("buttons.holdRevoke")}
              </HoldDeleteButton>
            </PersonRow>
          ))}
        </RowGlide>
      )}

      <SettingRow
        className="flex-row items-center gap-4"
        title={t("settings.membersCanLock")}
        text={t("settings.membersCanLockHelp")}
      >
        <Switch
          checked={membersCanLock}
          onChange={(next) => void changeMembersCanLock(next)}
          label={t("settings.membersCanLock")}
        />
      </SettingRow>
      <p className="border-t border-border pt-4 text-[13px] leading-5 text-muted-foreground">
        {t("settings.sessionsGeoNote")}
      </p>
    </div>
  );
}

function PersonRow({
  name,
  note,
  text,
  devices,
  children,
}: {
  name: string;
  note?: string;
  text: (string | null)[];
  devices?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div
      data-glide-row
      className="flex flex-col gap-3 rounded-xl p-3 @3xl:min-h-[68px] @3xl:flex-row @3xl:items-center"
    >
      <div className="flex min-w-0 items-center gap-3 @3xl:w-60 @3xl:shrink-0">
        <span
          aria-hidden
          className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-border bg-card font-semibold uppercase"
        >
          {name.charAt(0)}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">
            {name}
            {note ? <span className="ml-1.5 font-normal text-muted-foreground">({note})</span> : null}
          </p>
          <p className="break-words text-[13px] leading-[18px] text-muted-foreground">
            {text.filter(Boolean).join(" · ")}
          </p>
        </div>
      </div>
      <div className="min-w-0 flex-1 empty:hidden @3xl:empty:block">{devices}</div>
      <div className="flex flex-wrap gap-2 @3xl:shrink-0">{children}</div>
    </div>
  );
}

function Devices({ login }: { login: TeamLogin | undefined }) {
  const t = useTranslations();
  if (!login?.activeSessionCount) {
    return <p className="text-[13px] text-muted-foreground">{t("settings.sessionsNone")}</p>;
  }
  return (
    <div className="text-[13px] leading-[18px] text-muted-foreground">
      <ul className="grid gap-1.5">
        {login.sessions.map((session) => (
          <Device key={session.sessionId} session={session} />
        ))}
      </ul>
      <p className="mt-1.5 pl-[26px]">
        {t("settings.sessionsCount", {
          count: login.activeSessionCount,
          max: login.maxDevices ?? t("settings.sessionsUnlimited"),
        })}
      </p>
    </div>
  );
}

function Device({ session }: { session: TeamSession }) {
  const t = useTranslations();
  const label = session.deviceLabel?.trim() || t("settings.sessionDeviceUnknown");
  const Icon = /iphone|ipad|android|phone|tablet/i.test(label) ? Smartphone : Monitor;
  return (
    <li className="flex gap-2.5">
      <Icon aria-hidden className="mt-px h-4 w-4 shrink-0" />
      <span className="min-w-0">
        <span className="font-medium text-foreground">{label}</span>
        <br />
        {formatSessionLocation(session) ?? t("settings.sessionLocationUnknown")},{" "}
        <time dateTime={session.lastSeenAt} title={t("settings.sessionLastSeen", { time: formatDate(session.lastSeenAt) })}>
          {formatDate(session.lastSeenAt)}
        </time>
      </span>
    </li>
  );
}
