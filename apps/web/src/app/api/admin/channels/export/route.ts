import { demoChannelAdminSnapshot, channelAdminToCsv } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";

/**
 * GET /api/admin/channels/export — CSV of the channel admin snapshot.
 * Platform admin only. Regenerates the same demo snapshot the dashboard shows
 * (dev/no-DB mode); the download is labelled as sample data.
 */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return new Response("برای دانلود گزارش باید وارد شوی.", { status: 401 });
  }
  if (user.role !== "admin") {
    return new Response("دسترسی مجاز نیست.", { status: 403 });
  }

  const snapshot = demoChannelAdminSnapshot(new Date());
  const csv = channelAdminToCsv(snapshot);
  // Prepend a BOM so Excel renders the Persian text as UTF-8.
  const body = "\uFEFF" + csv;

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="channel-admin-demo.csv"',
      "Cache-Control": "no-store",
    },
  });
}
