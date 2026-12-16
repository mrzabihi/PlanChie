/**
 * ST08 — pure builder for the self-service data export payload.
 *
 * Kept separate from the route so the shape is unit-tested: the export must
 * contain only the caller's own readable data and must never include session
 * tokens, session hashes, OTPs, or the encrypted national-id ciphertext.
 */

export interface ExportAccountIdentity {
  displayName: string | null;
  handle: string | null;
  email: string | null;
  role: string;
  createdAt: number;
}

export interface ExportProfile {
  firstNameFa: string | null;
  lastNameFa: string | null;
  firstNameEn: string | null;
  lastNameEn: string | null;
  birthDate: string | null;
  fatherNameFa: string | null;
  nationalIdEnc: string | null;
  avatarUrl: string | null;
  cityFa: string | null;
  cityEn: string | null;
  provinceFa: string | null;
  provinceEn: string | null;
  countryFa: string | null;
  countryEn: string | null;
  bio: string | null;
  updatedAt: number;
}

export interface ExportPlan {
  id: string;
  title: string;
  status: string;
  visibility: string;
  priceModel: string;
  createdAt: Date;
}

export interface ExportNotification {
  id: string;
  kind: string;
  title: string;
  body: string;
  href: string | null;
  read: boolean;
  createdAt: string;
}

export interface ExportSession {
  id: string;
  createdAt: number;
  lastSeenAt: number;
  expiresAt: number;
  revokedAt: number | null;
  current: boolean;
}

export interface ExportInput {
  exportedAt: string;
  account: ExportAccountIdentity | null;
  profile: ExportProfile | null;
  plans: ExportPlan[];
  notifications: ExportNotification[];
  notificationPreference: unknown;
  sessions: ExportSession[];
}

export function buildAccountExport(input: ExportInput) {
  const { profile } = input;
  return {
    exportedAt: input.exportedAt,
    account: input.account,
    // The encrypted national-id ciphertext is not readable data and is never
    // included in a user-facing export.
    profile: profile ? { ...profile, nationalIdEnc: undefined } : profile,
    plans: input.plans.map((p) => ({
      id: p.id,
      title: p.title,
      status: p.status,
      visibility: p.visibility,
      priceModel: p.priceModel,
      createdAt: p.createdAt.toISOString(),
    })),
    notifications: input.notifications.map((n) => ({
      id: n.id,
      kind: n.kind,
      title: n.title,
      body: n.body,
      href: n.href,
      read: n.read,
      createdAt: n.createdAt,
    })),
    notificationPreference: input.notificationPreference,
    sessions: input.sessions.map((s) => ({
      id: s.id,
      createdAt: new Date(s.createdAt).toISOString(),
      lastSeenAt: new Date(s.lastSeenAt).toISOString(),
      expiresAt: new Date(s.expiresAt).toISOString(),
      revokedAt: s.revokedAt ? new Date(s.revokedAt).toISOString() : null,
      current: s.current,
    })),
  };
}
