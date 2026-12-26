/**
 * Email notification provider (fetch-based, no SDK dependency).
 *
 * Supported providers, selected by `EMAIL_PROVIDER`:
 *   - `resend`  → POST https://api.resend.com/emails with `EMAIL_API_KEY`
 *   - `webhook` → POST `EMAIL_WEBHOOK_URL` with an optional bearer token
 *
 * `EMAIL_FROM` is the sender address (required for `resend`). When the
 * selected provider's credentials are missing the factory returns null and the
 * caller falls back to the fail-closed adapter.
 *
 * The message body is plain text derived from the notification title/body and
 * an absolute link built from `APP_URL`. No secrets are ever included.
 */

export interface EmailProviderConfig {
  provider: "resend" | "webhook";
  apiKey?: string;
  from?: string;
  webhookUrl?: string;
  appUrl: string;
}

export function readEmailProviderConfig(
  env: NodeJS.ProcessEnv = process.env,
): EmailProviderConfig | null {
  const provider = env.EMAIL_PROVIDER?.trim().toLowerCase();
  const appUrl = (env.APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");
  if (provider === "resend") {
    const apiKey = env.EMAIL_API_KEY?.trim();
    const from = env.EMAIL_FROM?.trim();
    if (!apiKey || !from) return null;
    return { provider, apiKey, from, appUrl };
  }
  if (provider === "webhook") {
    const webhookUrl = env.EMAIL_WEBHOOK_URL?.trim();
    if (!webhookUrl || !/^https:\/\//.test(webhookUrl)) return null;
    return { provider, webhookUrl, apiKey: env.EMAIL_API_KEY?.trim(), appUrl };
  }
  return null;
}

export interface EmailNotification {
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

export async function sendEmailNotification(
  config: EmailProviderConfig,
  message: EmailNotification,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  const link = absoluteLink(config.appUrl, message.href);
  const text = link ? `${message.body}\n\n${link}` : message.body;

  if (config.provider === "resend") {
    const res = await fetchImpl("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        authorization: `Bearer ${config.apiKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        from: config.from,
        to: [message.to],
        subject: message.title,
        text,
      }),
    });
    if (!res.ok) throw new Error(`email provider responded ${res.status}`);
    return;
  }

  const res = await fetchImpl(config.webhookUrl!, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(config.apiKey ? { authorization: `Bearer ${config.apiKey}` } : {}),
    },
    body: JSON.stringify({
      to: message.to,
      subject: message.title,
      text,
      href: link,
    }),
  });
  if (!res.ok) throw new Error(`email webhook responded ${res.status}`);
}
