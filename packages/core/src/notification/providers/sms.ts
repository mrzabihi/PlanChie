/**
 * SMS notification provider (fetch-based, no SDK dependency).
 *
 * Supported providers, selected by `SMS_PROVIDER`:
 *   - `kavenegar` → POST https://api.kavenegar.com/v1/{key}/sms/send.json
 *   - `webhook`   → POST `SMS_WEBHOOK_URL` with an optional bearer token
 *
 * `SMS_SENDER` is the sender line (optional for Kavenegar). When the selected
 * provider's credentials are missing the factory returns null and the caller
 * falls back to the fail-closed adapter.
 *
 * The destination is an E.164 phone number decrypted from `user.phone_enc` at
 * send time; it is never logged.
 */

export interface SmsProviderConfig {
  provider: "kavenegar" | "webhook";
  apiKey?: string;
  sender?: string;
  webhookUrl?: string;
  appUrl: string;
}

export function readSmsProviderConfig(
  env: NodeJS.ProcessEnv = process.env,
): SmsProviderConfig | null {
  const provider = env.SMS_PROVIDER?.trim().toLowerCase();
  const appUrl = (env.APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");
  if (provider === "kavenegar") {
    const apiKey = env.SMS_API_KEY?.trim();
    if (!apiKey) return null;
    return { provider, apiKey, sender: env.SMS_SENDER?.trim(), appUrl };
  }
  if (provider === "webhook") {
    const webhookUrl = env.SMS_WEBHOOK_URL?.trim();
    if (!webhookUrl || !/^https:\/\//.test(webhookUrl)) return null;
    return { provider, webhookUrl, apiKey: env.SMS_API_KEY?.trim(), appUrl };
  }
  return null;
}

export interface SmsNotification {
  to: string;
  title: string;
  body: string;
  href: string | null;
}

function absoluteLink(appUrl: string, href: string | null): string | null {
  if (!href) return null;
  if (!href.startsWith("/") || href.startsWith("//")) return null;
  return `${appUrl}${href}`;
}

export async function sendSmsNotification(
  config: SmsProviderConfig,
  message: SmsNotification,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  const link = absoluteLink(config.appUrl, message.href);
  const text = link ? `${message.title}\n${message.body}\n${link}` : `${message.title}\n${message.body}`;

  if (config.provider === "kavenegar") {
    const params = new URLSearchParams({
      receptor: message.to,
      message: text,
    });
    if (config.sender) params.set("sender", config.sender);
    const res = await fetchImpl(
      `https://api.kavenegar.com/v1/${encodeURIComponent(config.apiKey!)}/sms/send.json`,
      {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: params.toString(),
      },
    );
    if (!res.ok) throw new Error(`sms provider responded ${res.status}`);
    return;
  }

  const res = await fetchImpl(config.webhookUrl!, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(config.apiKey ? { authorization: `Bearer ${config.apiKey}` } : {}),
    },
    body: JSON.stringify({ to: message.to, text, href: link }),
  });
  if (!res.ok) throw new Error(`sms webhook responded ${res.status}`);
}
