import { ADMIN_PERMISSIONS, listAdminAccounts } from "@planchie/core/admin";
import { requirePermission } from "@/lib/admin/guard";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/states";
import { StaffClient, type StaffRow } from "./staff-client";

export const metadata = { title: "کارکنان و نقش‌ها" };
export const dynamic = "force-dynamic";

/**
 * Admin accounts live in the admin process's own store, so this server
 * component reads them directly (no bridge, no self-fetch that would drop the
 * session cookie). Never returns password hashes, TOTP secrets, or the
 * temporary-credential hash.
 *
 * Reads the real repository in both modes: the dev store when no DB is
 * configured, the Postgres `admin_account` table otherwise.
 */
async function loadStaff(): Promise<StaffRow[]> {
  const accounts = await listAdminAccounts();
  return accounts.map((a) => ({
    id: a.id,
    username: a.username,
    roles: a.roles,
    status: a.status,
    mustChangePassword: a.mustChangePassword,
    userId: a.userId,
    permissionOverrides: a.permissionOverrides,
    createdAt: a.createdAt,
  }));
}

export default async function StaffPage() {
  const { permissions } = await requirePermission("admin.account.read");
  const rows = await loadStaff();

  const canWrite = permissions.has("admin.account.write");
  const canAssign = permissions.has("admin.account.role.assign");

  const catalog = ADMIN_PERMISSIONS.map((key) => ({
    key,
    group: key.split(".")[1] ?? "other",
  }));

  return (
    <>
      <PageHeader
        title="کارکنان و نقش‌ها"
        description="حساب‌های ادمین پنل؛ هر ادمین از یک کاربر موجود پلتفرم ساخته می‌شود و با نقش‌ها و دسترسی‌های ویژه کنترل می‌شود"
      />

      {rows.length === 0 ? (
        <EmptyState
          title="حساب ادمینی ثبت نشده"
          description="حساب bootstrap در اولین ورود ساخته می‌شود"
        />
      ) : (
        <StaffClient
          rows={rows}
          catalog={catalog}
          canWrite={canWrite}
          canAssign={canAssign}
        />
      )}
    </>
  );
}
