import type { Metadata } from "next";
import { getAuthorizedInvite, getInviteShell } from "@planchie/core";
import { appUrl } from "@/lib/config/domains";
import { readInviteGrantCookie } from "@/lib/invite/cookies";
import { stickerPath } from "@/lib/sticker-assets";
import InviteClient from "./invite-client";
import "./invite.css";

/**
 * Standalone invitation page — deliberately OUTSIDE the (product) route group
 * so it renders with the bare root shell (no sidebar / bottom-nav), like a
 * share card. `force-dynamic`: an invite's lock state changes (expire/cancel)
 * and must never be statically cached.
 */
export const dynamic = "force-dynamic";

/**
 * Open Graph / metadata must never leak private plan data before unlock.
 * It is a generic, fixed teaser — same for every invite.
 */
export function generateMetadata(): Metadata {
  return {
    title: "یه دعوت منتظرته",
    description: "یک دعوت‌نامه از پلن‌چیه؟ برایت رسیده است.",
    robots: { index: false, follow: false },
    openGraph: {
      title: "یه دعوت منتظرته",
      description: "یک دعوت‌نامه از پلن‌چیه؟ برایت رسیده است.",
    },
  };
}

export default async function InvitePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const shell = await getInviteShell(id);
  if (!shell) {
    return (
      <div className="ivt-page">
        <div className="ivt-card ivt-card--locked">
          <h1 className="ivt-card__title">دعوت پیدا نشد</h1>
          <p className="ivt-card__teaser">این لینک معتبر نیست یا حذف شده است.</p>
        </div>
      </div>
    );
  }

  // Re-check the scoped grant on every render (cookie → hash → grant lookup).
  const grantToken = await readInviteGrantCookie(id);
  const authorized = await getAuthorizedInvite(id, grantToken);

  // Resolve the plan's explicit sticker to a real registry URL on the server,
  // so the invite card's event image is in the first HTML paint (no client
  // fetch, no broken-image flash). Null → the branded fallback band.
  const stickerSrc =
    authorized?.artChoice?.kind === "sticker" && typeof authorized.artChoice.id === "number"
      ? stickerPath(authorized.artChoice.id)
      : null;

  return (
    <div className="ivt-page">
      <InviteClient
        id={id}
        shell={shell}
        inviteUrl={appUrl(`/invite/${id}`)}
        initialInvite={authorized}
        stickerSrc={stickerSrc}
      />
    </div>
  );
}
