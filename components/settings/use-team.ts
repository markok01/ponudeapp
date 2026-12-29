"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { useTranslations } from "@/lib/i18n/locale-provider";

export interface TeamUser {
  id: number;
  email: string;
  name: string;
  role: string;
  active: boolean;
}

export interface TeamInvite {
  id: number;
  email: string;
  name: string;
  role: string;
  expires_at: string;
  /** null za pozive napravljene pre nego što je link mogao da se kopira. */
  link: string | null;
}

export interface TeamSession {
  sessionId: string;
  lastSeenAt: string;
  deviceLabel: string | null;
  geoCity: string | null;
  geoCountry: string | null;
  geoCountryCode: string | null;
}

export interface TeamLogin {
  userId: number;
  activeSessionCount: number;
  maxDevices: number | null;
  sessions: TeamSession[];
}

async function readJson<T>(url: string): Promise<T | null> {
  const res = await fetch(url);
  if (res.status === 403) return null;
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data as T;
}

/** Članovi, pozivi i prijave firme; vide ih samo vlasnik i admin. */
export function useTeam(enabled: boolean) {
  const t = useTranslations();
  const [users, setUsers] = useState<TeamUser[]>([]);
  const [invites, setInvites] = useState<TeamInvite[]>([]);
  /** null dok prijave nisu poznate. */
  const [logins, setLogins] = useState<TeamLogin[] | null>(null);
  const [currentUserId, setCurrentUserId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    // Prijave i članovi se učitavaju odvojeno, da greška u jednom ne sakrije drugo.
    await Promise.all([
      Promise.all([
        readJson<TeamUser[]>("/api/admin/users"),
        readJson<TeamInvite[]>("/api/admin/invites"),
      ]).then(
        ([nextUsers, nextInvites]) => {
          setUsers(nextUsers ?? []);
          setInvites(nextInvites ?? []);
        },
        () => toast.error(t("settings.usersLoadFailed")),
      ),
      Promise.all([
        readJson<{ users?: TeamLogin[] }>("/api/admin/sessions"),
        readJson<{ user?: { id?: number } | null }>("/api/auth/me"),
      ]).then(
        ([sessions, me]) => {
          setLogins(sessions ? (sessions.users ?? []) : null);
          if (me?.user?.id) setCurrentUserId(me.user.id);
        },
        () => {
          setLogins(null);
          toast.error(t("settings.sessionsLoadFailed"));
        },
      ),
    ]);
    setLoading(false);
  }, [t]);

  useEffect(() => {
    if (enabled) void reload();
  }, [enabled, reload]);

  return { users, invites, logins, currentUserId, loading, reload };
}

export type Team = ReturnType<typeof useTeam>;
