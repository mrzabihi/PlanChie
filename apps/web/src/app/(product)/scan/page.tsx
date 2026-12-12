import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { loginHref } from "@/lib/config/redirect";
import { getBreadcrumbs } from "@/lib/breadcrumbs";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Scanner } from "./scanner";
import "./scan.css";

export const metadata = { title: "اسکن بلیت" };
export const dynamic = "force-dynamic";

const SCANNER_ROLES = new Set(["host", "curator", "admin"]);

/**
 * Door scanner page. Server-side role gate mirrors the API: only a host,
 * curator, or admin may open it. A host may only admit tickets for their own
 * plan — that finer check is enforced in the check-in use-case, not here.
 */
export default async function ScanPage() {
  const user = await getCurrentUser();
  if (!user) redirect(loginHref("/scan"));
  if (!SCANNER_ROLES.has(user.role)) redirect("/home");

  const breadcrumbs = getBreadcrumbs("/scan");

  return (
    <div className="container container--narrow">
      <Breadcrumbs items={breadcrumbs} />

      <header className="page-head">
        <div className="page-head__text">
          <span className="eyebrow">در محل</span>
          <h1 className="page-head__title">اسکن بلیت</h1>
          <p className="page-head__lead">
            کد QR بلیت مهمان را اسکن کن یا کد را دستی وارد کن. تأیید ورود فقط سمت سرور انجام
            می‌شود و هر بلیت یک‌بار پذیرفته می‌شود.
          </p>
        </div>
      </header>

      <Scanner />
    </div>
  );
}
