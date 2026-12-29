"use client";

import { useEffect, useState } from "react";
import { sharedGet } from "@/lib/client-api";

export type AdminAccessState = "loading" | "admin" | "not-admin";

/** Owner i admin vide staff UI (korisnici, invite, logo). */
export function useIsAdmin(): AdminAccessState {
  const [state, setState] = useState<AdminAccessState>("loading");

  useEffect(() => {
    let cancelled = false;

    sharedGet<{ authEnabled?: boolean; user?: { role?: string } | null }>("/api/auth/me")
      .then(({ data }) => {
        if (cancelled) return;
        if (!data?.authEnabled) {
          setState("not-admin");
          return;
        }
        setState(data.user?.role === "admin" || data.user?.role === "owner" ? "admin" : "not-admin");
      })
      .catch(() => {
        if (!cancelled) setState("not-admin");
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}
