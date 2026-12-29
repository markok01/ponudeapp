"use client";

import { useEffect, useState } from "react";
import { sharedGet } from "@/lib/client-api";

export function useOrgAccess() {
  const [access, setAccess] = useState({
    loading: true,
    staff: false,
    canLockQuotes: false,
  });

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      sharedGet<{ authEnabled?: boolean; user?: { role?: string } | null }>("/api/auth/me").then(
        (r) => r.data,
      ),
      sharedGet<{ membersCanLockQuotes?: boolean }>("/api/settings").then((r) =>
        r.ok ? r.data : null,
      ),
    ])
      .then(([me, settings]) => {
        if (cancelled) return;
        const authOff = me?.authEnabled === false;
        const role = me?.user?.role;
        const staff = authOff || role === "owner" || role === "admin";
        setAccess({
          loading: false,
          staff,
          canLockQuotes: staff || Boolean(settings?.membersCanLockQuotes),
        });
      })
      .catch(() => {
        if (!cancelled) {
          setAccess({ loading: false, staff: false, canLockQuotes: false });
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return access;
}
