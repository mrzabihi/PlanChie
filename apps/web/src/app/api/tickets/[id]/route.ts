import { NextResponse } from "next/server";
import { getTicketForOwner } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";

/**
 * GET /api/tickets/[id] — the ticket's OWNER only. Returns the QR credential.
 * Any other user gets 404 (not 403) so ticket ids cannot be enumerated.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای دیدن بلیت باید وارد شوی." },
      { status: 401 },
    );
  }

  const { id } = await params;
  const ticket = await getTicketForOwner(id, user.userId);
  if (!ticket) {
    return NextResponse.json(
      { code: "NOT_FOUND", message_fa: "بلیت پیدا نشد." },
      { status: 404 },
    );
  }

  return NextResponse.json({ ticket });
}
