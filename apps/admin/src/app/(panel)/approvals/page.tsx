import { requirePermission } from "@/lib/admin/guard";
import { listApprovals, type ApprovalView } from "@planchie/core/admin";
import { PageHeader } from "@/components/ui/page-header";
import { ApprovalsClient } from "./approvals-client";

export const metadata = { title: "تأییدهای دوگانه" };
export const dynamic = "force-dynamic";

/**
 * Maker-checker approvals (Phase 2).
 *
 * Lists pending and decided approval requests. A sensitive action is requested
 * by one admin and applied only after a DIFFERENT admin approves — the page
 * surfaces both the queue and the history so the two-person rule is auditable.
 */
export default async function ApprovalsPage() {
  const { principal } = await requirePermission("admin.account.read");

  let rows: ApprovalView[] = [];
  let loadError: string | null = null;
  try {
    rows = await listApprovals();
  } catch {
    loadError = "بارگذاری درخواست‌های تأیید ناموفق بود";
  }

  const pending = rows.filter((r) => r.status === "pending");

  return (
    <>
      <PageHeader
        title="تأییدهای دوگانه"
        description={`${pending.length.toLocaleString("fa-IR")} درخواست در انتظار تأیید؛ عملیات حساس فقط با تأیید یک مدیر دیگر اعمال می‌شود`}
      />
      <ApprovalsClient
        initialRows={rows}
        currentAdminId={principal.adminId}
        loadError={loadError}
      />
    </>
  );
}
