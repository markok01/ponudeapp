"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef } from "react";
import { sharedGet } from "@/lib/client-api";
import { isPublicPath } from "@/lib/public-paths";
import { keepDraftsOnLeave } from "@/lib/quote-draft";

const CHECK_INTERVAL_MS = 10_000;
/** Kad se strana ne vidi proverava se ređe; prijava ostaje živa kao i do sada. */
const HIDDEN_INTERVAL_MS = 60_000;
const RETRY_DELAY_MS = 800;
const LOGOUT_FAIL_THRESHOLD = 3;

/** Proverava sesiju u pozadini — izbacuje deaktiviranog korisnika nakon više uzastopnih potvrda. */
export function SessionGuard() {
  const pathname = usePathname();
  const router = useRouter();
  const failCountRef = useRef(0);

  const runningRef = useRef(false);
  const lastRef = useRef(0);

  const check = useCallback(async () => {
    // Povratak na stranu javi i "focus" i "visibilitychange": dovoljna je jedna provera.
    if (runningRef.current) return;
    if (isPublicPath(pathname)) {
      failCountRef.current = 0;
      return;
    }

    async function fetchMe() {
      const res = await sharedGet<{ authEnabled?: boolean; authenticated?: boolean }>(
        "/api/auth/me",
      );
      return res.ok ? res.data : null;
    }

    runningRef.current = true;
    lastRef.current = Date.now();
    try {
      let data = await fetchMe();
      if (data?.authEnabled === true && data.authenticated === false) {
        await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
        data = await fetchMe();
      }

      if (data?.authEnabled === true && data.authenticated === false) {
        failCountRef.current += 1;
        if (failCountRef.current < LOGOUT_FAIL_THRESHOLD) return;

        keepDraftsOnLeave();
        router.replace("/login?reason=session_revoked");
        router.refresh();
        return;
      }

      if (data?.authenticated === true) {
        failCountRef.current = 0;
      }
    } catch {
      /* mreža — preskoči */
    } finally {
      runningRef.current = false;
    }
  }, [pathname, router]);

  useEffect(() => {
    void check();
    const id = window.setInterval(() => {
      if (document.hidden && Date.now() - lastRef.current < HIDDEN_INTERVAL_MS) return;
      void check();
    }, CHECK_INTERVAL_MS);
    const onFocus = () => {
      if (!document.hidden) void check();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [check]);

  return null;
}
