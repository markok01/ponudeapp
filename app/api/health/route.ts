import { NextResponse } from "next/server";
import { isAuthEnabled, isAuthRequired } from "@/lib/auth-config";
import { query, resolveMysqlDatabase, type RowDataPacket } from "@/lib/db";
import { isResendConfigured } from "@/lib/email";
import { isStripeConfigured } from "@/lib/stripe";
import { healthAlertsConfigured } from "@/services/health-watchdog";
import { getAppUrl } from "@/lib/app-url";
import { googleRedirectUri } from "@/lib/google-oauth";

function dbErrorCode(error: unknown): string {
  if (error && typeof error === "object" && "code" in error) {
    const code = String((error as { code: unknown }).code).trim();
    if (code) return code;
  }
  return "query_failed";
}

/** Brza dijagnostika deploy-a (bez osetljivih podataka). */
export async function GET() {
  const effectiveDb = resolveMysqlDatabase();
  const sharedDb = process.env.MYSQL_DATABASE?.trim() ?? "";

  const checks: Record<string, string | number | boolean> = {
    authEnabled: isAuthEnabled(),
    authRequired: isAuthRequired(),
    jwtSecret: Boolean(process.env.JWT_SECRET?.trim()),
    mysqlHost: Boolean(process.env.MYSQL_HOST?.trim()),
    mysqlDatabase: effectiveDb,
    mysqlDatabaseShared: sharedDb,
    ponudeappDatabaseOverride: Boolean(process.env.PONUDEAPP_DATABASE?.trim()),
    mysqlUser: Boolean(process.env.MYSQL_USER?.trim()),
    mysqlPassword: Boolean(process.env.MYSQL_PASSWORD?.trim()),
    stripeConfigured: isStripeConfigured(),
    resendConfigured: isResendConfigured(),
    healthAlertsConfigured: healthAlertsConfigured(),
    appUrl: getAppUrl().replace(/^https?:\/\//, ""),
    googleRedirectUri: googleRedirectUri().replace(/^https?:\/\//, ""),
  };

  if (sharedDb && sharedDb !== effectiveDb) {
    checks.databaseNote =
      "Koristi se PONUDEAPP_DATABASE override (Shared MYSQL_DATABASE je za Budget).";
  }

  if (effectiveDb === "defaultdb") {
    checks.databaseWarning =
      "Pogrešna baza! Na Vercel Project dodaj PONUDEAPP_DATABASE=ponudaapp";
  }

  try {
    await query<RowDataPacket[]>(`SELECT 1 AS ok`);
    checks.dbPing = "ok";
  } catch (error) {
    checks.dbPing = "error";
    checks.dbPingCode = dbErrorCode(error);
  }

  try {
    const rows = await query<RowDataPacket[]>(`SELECT COUNT(*) AS cnt FROM users`);
    checks.db = "ok";
    checks.users = Number(rows[0]?.cnt ?? 0);
  } catch (error) {
    checks.db = "error";
    checks.dbMessage = dbErrorCode(error);
  }

  const ok =
    checks.dbPing === "ok" &&
    checks.db === "ok" &&
    effectiveDb !== "defaultdb" &&
    (!checks.authRequired || (checks.jwtSecret && Number(checks.users) > 0));

  return NextResponse.json(
    { ok, checks },
    { status: ok ? 200 : 503 },
  );
}
