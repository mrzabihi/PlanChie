import { NextResponse } from "next/server";
import { bootstrapAdmin, loginAdmin } from "@planchie/core/admin";
import { AppError } from "@planchie/shared";
import { setAdminSessionCookie } from "@/lib/admin/cookies";
import { guardOrigin } from "@/lib/admin/origin-guard";

export async function POST(req: Request) {
  const csrf = guardOrigin(req);
  if (csrf) return csrf;
  try {
    // Ensure the bootstrap account exists (idempotent; fail-closed in prod).
    const boot = await bootstrapAdmin();
    if (boot.reason === "bootstrap_secret_missing") {
      return NextResponse.json(
        {
          code: "CONFIG",
          message_fa:
            "پنل ادمین هنوز پیکربندی نشده است؛ PLANCHIE_ADMIN_BOOTSTRAP_PASSWORD را تنظیم کن",
        },
        { status: 503 },
      );
    }

    const body: unknown = await req.json();
    const raw = (body ?? {}) as Record<string, unknown>;
    const result = await loginAdmin({
      username: typeof raw.username === "string" ? raw.username : "",
      password: typeof raw.password === "string" ? raw.password : "",
      totp: typeof raw.totp === "string" && raw.totp !== "" ? raw.totp : undefined,
      userAgent: req.headers.get("user-agent"),
    });

    await setAdminSessionCookie(result.token);
    return NextResponse.json({
      ok: true,
      requiresSetup: result.requiresSetup,
      username: result.username,
    });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus });
    }
    // A raw (non-AppError) throw here is almost always the storage layer: the
    // admin panel is running against Postgres (AUTH_DEV_MODE off) and the DB is
    // unreachable. Surface an actionable message instead of a generic 500 so the
    // operator knows to enable dev mode or start the database.
    const code = (err as { code?: string }).code;
    if (
      code === "ECONNREFUSED" ||
      code === "ENOTFOUND" ||
      code === "ETIMEDOUT" ||
      code === "ECONNRESET" ||
      code === "28P01" ||
      code === "3D000"
    ) {
      return NextResponse.json(
        {
          code: "STORAGE_UNAVAILABLE",
          message_fa:
            "سرویس ورود به پایگاه داده دسترسی ندارد؛ برای اجرای محلی AUTH_DEV_MODE=1 را فعال کن یا پایگاه داده را بالا بیاور",
        },
        { status: 503 },
      );
    }
    return NextResponse.json({ code: "INTERNAL", message_fa: "خطای غیرمنتظره" }, { status: 500 });
  }
}
