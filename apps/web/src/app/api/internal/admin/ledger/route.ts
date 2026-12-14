import { accountBalanceReport, listEntries } from "@planchie/core/admin-bridge";
import {
  bridgeDisabledResponse,
  isInternalAdminAuthorized,
  isInternalAdminBridgeEnabled,
  unauthorizedResponse,
} from "@/lib/admin-bridge/auth";

/**
 * GET /api/internal/admin/ledger — the double-entry journal + account balances.
 *
 * Service-token only. Read-only: entries are posted by the money usecases, never
 * from here. Returns the newest entries and the net balance per account so the
 * finance UI can show that debits equal credits.
 */
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!isInternalAdminBridgeEnabled()) return bridgeDisabledResponse();
  if (!isInternalAdminAuthorized(req)) return unauthorizedResponse();

  const url = new URL(req.url);
  const limitRaw = Number(url.searchParams.get("limit"));
  const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(limitRaw, 500) : 200;

  const [entries, balances] = await Promise.all([listEntries(limit), accountBalanceReport()]);
  const balanceRows = [...balances.entries()].map(([accountCode, balance]) => ({
    accountCode,
    balance,
  }));

  return Response.json({
    asOf: new Date().toISOString(),
    entries,
    balances: balanceRows,
  });
}
