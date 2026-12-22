/**
 * Email delivery boundary. Mirrors `sms-adapter.ts`.
 *
 * The login-method change (ST05) can confirm a new email address with a
 * one-time code. Like SMS, the use-case never talks to a provider directly —
 * it calls an `EmailAdapter`. In local development the adapter simulates
 * delivery without exposing the code; in production with no provider
 * configured it fails closed instead of silently pretending a message was
 * sent.
 */

export interface EmailMessage {
  /** Destination email address. */
  to: string;
  /** The 6-digit code. Never log this. */
  code: string;
  /** Optional subject/body for non-OTP notices (e.g. a security alert). */
  subject?: string;
  text?: string;
}

export interface EmailAdapter {
  /** Human-readable provider name, for logs/health (never includes secrets). */
  readonly name: string;
  /** True when this adapter actually delivers messages. */
  readonly delivers: boolean;
  send(message: EmailMessage): Promise<void>;
}

/** Local dev: pretends to send, exposes nothing. */
export class DevEmailAdapter implements EmailAdapter {
  readonly name = "dev-simulated";
  readonly delivers = false;
  async send(): Promise<void> {
    // Intentionally a no-op. The dev OTP is read from env server-side.
  }
}

/** Production with no provider configured: fail closed. */
export class NullEmailAdapter implements EmailAdapter {
  readonly name = "unconfigured";
  readonly delivers = false;
  async send(): Promise<void> {
    throw new Error(
      "No email provider is configured. Refusing to send OTP in production. " +
        "Configure an EmailAdapter before enabling email login.",
    );
  }
}

/**
 * Resolve the active adapter. A real provider plugs in here later by returning
 * its own `EmailAdapter` when its credentials are present.
 */
export function getEmailAdapter(): EmailAdapter {
  if (process.env.NODE_ENV === "production") {
    // TODO(R2+): return a real provider adapter when credentials are configured.
    return new NullEmailAdapter();
  }
  return new DevEmailAdapter();
}
