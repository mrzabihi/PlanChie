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

/**
 * Dev-only record of simulated sends, so tests can assert that an alert was
 * addressed to the right destination. Stores the destination and whether a
 * code was attached — never the code itself.
 */
export interface DevSentEmail {
  to: string;
  hasCode: boolean;
  subject?: string;
}

const globalForEmail = globalThis as unknown as { __planchieDevSentEmail?: DevSentEmail[] };

function devSentEmail(): DevSentEmail[] {
  if (!globalForEmail.__planchieDevSentEmail) globalForEmail.__planchieDevSentEmail = [];
  return globalForEmail.__planchieDevSentEmail;
}

export function devListSentEmail(): DevSentEmail[] {
  return [...devSentEmail()];
}

export function devResetSentEmail(): void {
  devSentEmail().length = 0;
}

/** Local dev: pretends to send, exposes nothing. */
export class DevEmailAdapter implements EmailAdapter {
  readonly name = "dev-simulated";
  readonly delivers = false;
  async send(message: EmailMessage): Promise<void> {
    // Intentionally a no-op. The dev OTP is read from env server-side.
    devSentEmail().push({
      to: message.to,
      hasCode: message.code.length > 0,
      subject: message.subject,
    });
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
