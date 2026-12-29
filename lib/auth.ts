import { timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import {
  getSessionMaxAgeSec,
  isAuthEnabled,
  SESSION_COOKIE,
} from "@/lib/auth-config";
import { isSuperAdmin } from "@/lib/superadmin";
import { writeSecurityAuditLog } from "@/lib/security/audit-log";
import { isRememberSession, parseSessionToken } from "@/lib/session-token";
import {
  getSessionAccount,
  noteSessionActivity,
  purgeExpiredSessions,
  revokeUserSession,
} from "@/services/user-sessions";

export {
  createSessionToken,
  isRememberSession,
  parseSessionToken,
  verifySessionToken,
  type SessionPayload,
} from "@/lib/session-token";

export {
  clearSessionCookieOptions,
  getSessionMaxAgeSec,
  isAuthEnabled,
  isAuthRequired,
  isLegacyPasswordAuth,
  SESSION_COOKIE,
  sessionCookieOptions,
} from "@/lib/auth-config";

/** Legacy APP_PASSWORD check — zadržano za lokalni dev bez users tabele. */
export function verifyAppPassword(password: string): boolean {
  const expected = process.env.APP_PASSWORD?.trim();
  if (!expected) return false;

  try {
    const a = Buffer.from(password);
    const b = Buffer.from(expected);
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export type SessionUser = {
  id: number;
  email: string;
  name: string;
  role: string;
  organizationId: number;
};

export type SessionContext = {
  user: SessionUser;
  organization: { id: number; name: string; onboardingCompleted: boolean };
};

/**
 * @param sessionToken — iz `request.cookies` u Route Handlerima (pouzdano u Next 16).
 *   Bez argumenta koristi `cookies()` (Server Components).
 */
export async function getSessionContext(
  sessionToken?: string | null,
): Promise<SessionContext | null> {
  if (!isAuthEnabled()) return null;

  let token = sessionToken;
  if (token === undefined) {
    const cookieStore = await cookies();
    token = cookieStore.get(SESSION_COOKIE)?.value;
  }
  const payload = parseSessionToken(token);
  if (!payload?.sid) return null;

  void purgeExpiredSessions();
  let account = await getSessionAccount(payload.sid, payload.userId);
  if (!account?.active || payload.sv !== account.sessionVersion) return null;
  if (!account.session) {
    await new Promise((resolve) => setTimeout(resolve, 150));
    account = await getSessionAccount(payload.sid, payload.userId);
    if (!account?.active || payload.sv !== account.sessionVersion) return null;
  }
  if (!account.session) {
    console.warn("[auth] session not found in DB", {
      userId: payload.userId,
      sidPrefix: payload.sid.slice(0, 8),
    });
    return null;
  }

  const remember = isRememberSession(payload);
  if (
    !remember &&
    account.session.idleExpired &&
    (account.role === "admin" || account.role === "owner" || isSuperAdmin(account))
  ) {
    await revokeUserSession(payload.sid);
    await writeSecurityAuditLog({
      requestId: "session-idle",
      eventType: "auth.session.revoked_idle",
      actorUserId: account.id,
      failureReason: "admin_idle_timeout",
    });
    return null;
  }

  if (!account.session.recentlyTouched) {
    await noteSessionActivity(payload.sid, remember ? getSessionMaxAgeSec(true) : undefined);
  }

  const { organization } = account;
  if (!organization) return null;
  if (organization.suspended && !isSuperAdmin(account)) return null;

  return {
    user: {
      id: account.id,
      email: account.email,
      name: account.name,
      role: account.role,
      organizationId: organization.id,
    },
    organization: {
      id: organization.id,
      name: organization.name,
      onboardingCompleted: organization.onboardingCompleted,
    },
  };
}

export async function getSessionUser(
  sessionToken?: string | null,
): Promise<SessionUser | null> {
  return (await getSessionContext(sessionToken))?.user ?? null;
}

export function getSessionFromRequest(request: NextRequest): boolean {
  if (!isAuthEnabled()) return true;
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  return parseSessionToken(token) !== null;
}

export async function getServerSession(): Promise<boolean> {
  if (!isAuthEnabled()) return true;
  const user = await getSessionUser();
  return user !== null;
}
