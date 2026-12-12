/**
 * Neshan error taxonomy. One shared mapper turns any upstream status code into
 * a stable `NeshanErrorCode`, and every code has an honest Persian message.
 * No technical jargon, no invented facts. Safe for client and server.
 */

export type NeshanErrorCode =
  | "NOT_CONFIGURED"
  | "SERVICE_DISABLED"
  | "INVALID_ARGUMENT"
  | "COORD_PARSE"
  | "KEY_INVALID"
  | "LIMIT_EXCEEDED"
  | "RATE_LIMITED"
  | "SERVICE_FORBIDDEN"
  | "UPSTREAM_ERROR"
  | "TIMEOUT"
  | "NO_ROUTE"
  | "UNKNOWN";

export interface NeshanErrorShape {
  code: NeshanErrorCode;
  /** Upstream HTTP status when known, otherwise null. */
  status: number | null;
  message_fa: string;
}

/** Upstream HTTP status → stable internal code (verified from Neshan docs). */
const STATUS_TO_CODE: Record<number, NeshanErrorCode> = {
  400: "INVALID_ARGUMENT",
  470: "COORD_PARSE",
  480: "KEY_INVALID",
  481: "LIMIT_EXCEEDED",
  482: "RATE_LIMITED",
  483: "KEY_INVALID",
  484: "SERVICE_FORBIDDEN",
  485: "SERVICE_DISABLED",
  500: "UPSTREAM_ERROR",
};

export function neshanStatusToCode(status: number): NeshanErrorCode {
  return STATUS_TO_CODE[status] ?? "UNKNOWN";
}

const MESSAGES: Record<NeshanErrorCode, string> = {
  NOT_CONFIGURED: "سرویس نقشه هنوز پیکربندی نشده است.",
  SERVICE_DISABLED: "این سرویس نقشه در پنل مدیریت غیرفعال شده است.",
  INVALID_ARGUMENT: "پارامترهای درخواست معتبر نیستند.",
  COORD_PARSE: "مختصات واردشده معتبر نیست.",
  KEY_INVALID: "کلید سرویس نقشه نامعتبر است.",
  LIMIT_EXCEEDED: "سقف درخواست این سرویس نقشه پر شده است.",
  RATE_LIMITED: "درخواست‌ها بیش از حد مجاز است؛ کمی بعد دوباره تلاش کنید.",
  SERVICE_FORBIDDEN: "این سرویس نقشه برای کلید شما فعال نیست.",
  UPSTREAM_ERROR: "سرویس نقشه در حال حاضر در دسترس نیست؛ کمی بعد دوباره تلاش کنید.",
  TIMEOUT: "پاسخ سرویس نقشه بیش از حد طول کشید؛ دوباره تلاش کنید.",
  NO_ROUTE: "مسیری بین این نقاط پیدا نشد.",
  UNKNOWN: "خطای ناشناخته‌ای در سرویس نقشه رخ داد.",
};

export function neshanMessageFa(code: NeshanErrorCode): string {
  return MESSAGES[code];
}

export function neshanError(
  code: NeshanErrorCode,
  status: number | null = null,
): NeshanErrorShape {
  return { code, status, message_fa: neshanMessageFa(code) };
}
