/**
 * SMS delivery boundary. ADR-0003.
 *
 * The OTP use-case never talks to a provider directly — it calls an
 * `SmsAdapter`. This keeps the OTP logic stable when a real SMS panel is
 * connected later, and makes the "no provider configured" case explicit and
 * safe instead of silently pretending a message was sent.
 *
 * ── Security ──────────────────────────────────────────────────────────────
 * - The OTP is passed to the adapter only at send time; it is never logged by
 *   this module, never returned to the client, and never persisted in plaintext.
 * - In local development with no provider, `DevSmsAdapter` simulates delivery
 *   WITHOUT exposing the code. The UI must not claim a real SMS was sent.
 * - In production with no provider, `getSmsAdapter()` returns a `NullSmsAdapter`
 *   that throws — login fails closed rather than accepting a fixed code.
 */

export interface SmsMessage {
  /** E.164 phone number, e.g. `+989123456789`. */
  to: string;
  /** The 6-digit code. Never log this. */
  code: string;
}

export interface SmsAdapter {
  /** Human-readable provider name, for logs/health (never includes secrets). */
  readonly name: string;
  /** True when this adapter actually delivers messages. */
  readonly delivers: boolean;
  send(message: SmsMessage): Promise<void>;
}

/** Local dev: pretends to send, exposes nothing. */
export class DevSmsAdapter implements SmsAdapter {
  readonly name = "dev-simulated";
  readonly delivers = false;
  async send(): Promise<void> {
    // Intentionally a no-op. The dev OTP is read from env server-side; the
    // code is never surfaced here, in logs, or in the API response.
  }
}

/** Production with no provider configured: fail closed. */
export class NullSmsAdapter implements SmsAdapter {
  readonly name = "unconfigured";
  readonly delivers = false;
  async send(): Promise<void> {
    throw new Error(
      "No SMS provider is configured. Refusing to send OTP in production. " +
        "Configure an SmsAdapter before enabling phone login.",
    );
  }
}

/**
 * Resolve the active adapter. A real provider (e.g. Kavenegar, SMS.ir) plugs in
 * here later by returning its own `SmsAdapter` when its credentials are present.
 */
export function getSmsAdapter(): SmsAdapter {
  if (process.env.NODE_ENV === "production") {
    // TODO(R2+): return a real provider adapter when credentials are configured.
    return new NullSmsAdapter();
  }
  return new DevSmsAdapter();
}
