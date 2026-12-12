import { NextResponse } from "next/server";
import { AppError } from "@planchie/shared";
import { getShowcase, seedMagazineDemo, setShowcaseSlot } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";
import { buildMagazineActor } from "@/lib/magazine/server";
import { logger } from "@/lib/logger";

/**
 * GET /api/magazine/showcase — public: the ویترین slots (reads work without
 * signup; slot management below requires homepage.publish).
 */
export async function GET() {
  seedMagazineDemo();
  try {
    const items = await getShowcase();
    return NextResponse.json({ ok: true, items });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus });
    }
    logger.error({ err }, "showcase read failed");
    return NextResponse.json({ code: "INTERNAL", message_fa: "خطای غیرمنتظره" }, { status: 500 });
  }
}

/** POST /api/magazine/showcase — admin/editor places a PUBLISHED article in a slot. */
export async function POST(req: Request) {
  seedMagazineDemo();
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای این کار باید وارد شوی." },
      { status: 401 },
    );
  }
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const result = await setShowcaseSlot(body, buildMagazineActor(user));
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus });
    }
    logger.error({ err }, "showcase update failed");
    return NextResponse.json({ code: "INTERNAL", message_fa: "خطای غیرمنتظره" }, { status: 500 });
  }
}