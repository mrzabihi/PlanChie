/**
 * Error model — ADR-0005 / docs/architecture/04-backend-architecture.md §5
 * Stable codes for tests; Persian user-facing messages; no internal leakage.
 */

export type ErrorCode =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "VALIDATION_FAILED"
  | "RATE_LIMITED"
  | "CAPACITY_FULL"
  | "CONFLICT"
  | "INVITATION_INVALID"
  | "INVITATION_EXPIRED"
  | "INVITATION_EXHAUSTED"
  | "PAYMENT_REQUIRED"
  | "IDEMPOTENCY_REPLAY"
  | "INTERNAL";

const HTTP_STATUS: Record<ErrorCode, number> = {
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  VALIDATION_FAILED: 422,
  RATE_LIMITED: 429,
  CAPACITY_FULL: 409,
  CONFLICT: 409,
  INVITATION_INVALID: 404,
  INVITATION_EXPIRED: 410,
  INVITATION_EXHAUSTED: 410,
  PAYMENT_REQUIRED: 402,
  IDEMPOTENCY_REPLAY: 200,
  INTERNAL: 500,
};

const RETRYABLE: ReadonlySet<ErrorCode> = new Set<ErrorCode>([
  "RATE_LIMITED",
  "INTERNAL",
]);

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly httpStatus: number;
  readonly retryable: boolean;
  readonly details?: unknown;

  constructor(code: ErrorCode, messageFa: string, details?: unknown) {
    super(messageFa);
    this.name = "AppError";
    this.code = code;
    this.httpStatus = HTTP_STATUS[code];
    this.retryable = RETRYABLE.has(code);
    if (details !== undefined) this.details = details;
  }

  toJSON() {
    return {
      code: this.code,
      message_fa: this.message,
      retryable: this.retryable,
      ...(this.details !== undefined ? { details: this.details } : {}),
    };
  }
}

export const Errors = {
  unauthenticated: () => new AppError("UNAUTHENTICATED", "برای این کار باید وارد شوی."),
  /**
   * A failed sign-in attempt (wrong username, password, or second factor).
   *
   * Same 401 code as `unauthenticated` — callers and tests key off the code —
   * but a distinct message. The generic "you must log in first" is correct for
   * a missing session and actively misleading on a rejected login: it reads as
   * "your session dropped" when the real cause is bad credentials. Deliberately
   * does not say WHICH factor failed (no user enumeration / factor probing).
   */
  invalidCredentials: () =>
    new AppError("UNAUTHENTICATED", "نام کاربری یا رمز عبور درست نیست"),
  forbidden: (msg = "اجازهٔ این کار را نداری.") => new AppError("FORBIDDEN", msg),
  notFound: (what = "مورد") => new AppError("NOT_FOUND", `${what} پیدا نشد.`),
  validation: (details?: unknown) =>
    new AppError("VALIDATION_FAILED", "اطلاعات واردشده معتبر نیست.", details),
  /** Validation failure with a specific, user-facing Persian message. */
  invalid: (message: string) => new AppError("VALIDATION_FAILED", message),
  /**
   * SE05 — a visible rate limit. `retryAfterSeconds` is carried in `details`
   * so the HTTP layer can send a `Retry-After` header and the client can show
   * how long to wait.
   */
  rateLimited: (retryAfterSeconds?: number) =>
    new AppError(
      "RATE_LIMITED",
      "کمی صبر کن و دوباره تلاش کن.",
      retryAfterSeconds !== undefined ? { retryAfterSeconds } : undefined,
    ),
  capacityFull: () => new AppError("CAPACITY_FULL", "ظرفیت این پلن پر شده است."),
  paymentRequired: () =>
    new AppError("PAYMENT_REQUIRED", "برای پیوستن به این پلن باید پرداخت را کامل کنی."),
  conflict: (msg = "این عملیات با وضعیت فعلی سازگار نیست.") => new AppError("CONFLICT", msg),
  internal: () => new AppError("INTERNAL", "خطای غیرمنتظره. لطفاً بعداً تلاش کن."),
  // Invitation (JTBD J2). Wrong-password and non-existent invite share the
  // same generic "invalid" message so callers can't probe which one failed.
  invitationInvalid: (msg = "دعوت معتبر نیست.") => new AppError("INVITATION_INVALID", msg),
  invitationExpired: () => new AppError("INVITATION_EXPIRED", "این دعوت منقضی شده است."),
  invitationExhausted: () => new AppError("INVITATION_EXHAUSTED", "ظرفیت این دعوت تکمیل شده است."),
} as const;
