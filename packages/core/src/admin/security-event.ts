import { adminSecurityEvent, db } from "@planchie/db";
import { devAppendSecurityEvent, isAdminDevMode } from "./dev-store";

/**
 * Admin security-event logging (Admin Control Center, Phase 1).
 *
 * Auth/security lifecycle events (login success/failure, MFA enrollment,
 * password change, logout, bootstrap) are written to a dedicated
 * `admin_security_event` table (dev: in-memory). No PII: `ipHash` is a salted
 * hash, `meta` never holds secrets or tokens.
 */

export const ADMIN_SECURITY_EVENTS = [
  "bootstrap_created",
  "login_success",
  "login_failed",
  "login_locked",
  "logout",
  "mfa_enrolled",
  "password_changed",
  "password_rehashed",
  "setup_required",
  "session_revoked",
  "recovery_codes_generated",
  "recovery_code_used",
  "user_renamed",
  "user_suspended",
  "user_reactivated",
  "approval_requested",
  "approval_approved",
  "approval_rejected",
] as const;
export type AdminSecurityEventType = (typeof ADMIN_SECURITY_EVENTS)[number];

export type AdminSecuritySeverity = "info" | "warning" | "critical";

export interface SecurityEventInput {
  adminId: string | null;
  event: AdminSecurityEventType;
  severity?: AdminSecuritySeverity;
  ipHash?: string | null;
  meta?: Record<string, unknown>;
}

export async function logAdminSecurityEvent(input: SecurityEventInput): Promise<void> {
  const event = {
    adminId: input.adminId,
    event: input.event,
    severity: input.severity ?? "info",
    ipHash: input.ipHash ?? null,
    meta: input.meta ?? {},
  };

  if (isAdminDevMode()) {
    devAppendSecurityEvent(event);
    return;
  }

  await db.insert(adminSecurityEvent).values(event);
}
