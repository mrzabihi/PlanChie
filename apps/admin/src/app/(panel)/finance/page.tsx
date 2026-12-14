import { requirePermission } from "@/lib/admin/guard";
import { bridgeGet } from "@/lib/admin/bridge";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { EmptyState, Notice } from "@/components/ui/states";

export const metadata = { title: "دفتر کل و تسویه" };
export const dynamic = "force-dynamic";

interface LedgerLine {
  accountCode: string;
  debit: number;
  credit: number;
}

interface LedgerEntry {
  id: string;
  reference: string;
  currency: string;
  memo: string | null;
  reversesEntryId: string | null;
  createdAt: string;
  lines: LedgerLine[];
}

interface BalanceRow {
  accountCode: string;
  balance: number;
}

interface LedgerResponse {
  asOf: string;
  entries: LedgerEntry[];
  balances: BalanceRow[];
}

const ACCOUNT_LABELS: Record<string, string> = {
  cash: "نقد",
  cash_in_transit: "نقد در راه",
  buyer_credit: "اعتبار خریدار",
  host_payable: "بستانکاری میزبان",
  tax_payable: "مالیات پرداختنی",
  refund_payable: "بازپرداخت پرداختنی",
  platform_revenue: "درآمد پلتفرم",
  payment_fee_expense: "هزینهٔ درگاه",
  opening_equity: "سرمایهٔ افتتاحیه",
};

function toman(rial: number): string {
  return `${Math.round(rial / 10).toLocaleString("fa-IR")} تومان`;
}

export default async function FinancePage() {
  await requirePermission("admin.finance.read");
  const result = await bridgeGet<LedgerResponse>("/api/internal/admin/ledger?limit=200");

  if (!result.ok) {
    return (
      <>
        <PageHeader title="دفتر کل و تسویه" description="ردیابی هر ریال تا سند" />
        <Notice tone="warn">{result.message_fa}</Notice>
      </>
    );
  }

  const { entries, balances } = result.data;
  // Balance invariant: sum of all signed balances must be zero (debits = credits).
  const netSum = balances.reduce((acc, b) => acc + b.balance, 0);

  return (
    <>
      <PageHeader
        title="دفتر کل و تسویه"
        description="دفتر دوطرفه؛ هر سند متوازن و تغییرناپذیر است و اصلاح فقط با سند معکوس انجام می‌شود"
      />

      <section className="finance-balances">
        <h2 className="section-title">ماندهٔ حساب‌ها</h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>حساب</th>
                <th>مانده</th>
              </tr>
            </thead>
            <tbody>
              {balances.length === 0 ? (
                <tr>
                  <td colSpan={2} className="muted">
                    هنوز سندی ثبت نشده
                  </td>
                </tr>
              ) : (
                balances.map((b) => (
                  <tr key={b.accountCode}>
                    <td>{ACCOUNT_LABELS[b.accountCode] ?? b.accountCode}</td>
                    <td className="num">{toman(b.balance)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <p className="muted" style={{ marginTop: "0.5rem" }}>
          جمع خالص همهٔ حساب‌ها: {toman(netSum)}{" "}
          {netSum === 0 ? (
            <Badge tone="ok">متوازن</Badge>
          ) : (
            <Badge tone="danger">نامتوازن</Badge>
          )}
        </p>
      </section>

      <section style={{ marginTop: "2rem" }}>
        <h2 className="section-title">دفتر روزنامه</h2>
        {entries.length === 0 ? (
          <EmptyState
            title="سندی ثبت نشده"
            description="با اولین پرداخت و فروش، دفتر روزنامه پر می‌شود"
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>زمان</th>
                  <th>مرجع</th>
                  <th>شرح</th>
                  <th>سطرها</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((e) => (
                  <tr key={e.id}>
                    <td className="num">
                      {new Date(e.createdAt).toLocaleString("fa-IR", {
                        calendar: "persian",
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                    <td dir="ltr" className="num">
                      {e.reference}
                      {e.reversesEntryId ? <Badge tone="warn">معکوس</Badge> : null}
                    </td>
                    <td>{e.memo ?? <span className="muted">—</span>}</td>
                    <td>
                      <ul className="ledger-lines">
                        {e.lines.map((l, i) => (
                          <li key={i} className="num">
                            {ACCOUNT_LABELS[l.accountCode] ?? l.accountCode}:{" "}
                            {l.debit > 0 ? `بدهکار ${toman(l.debit)}` : `بستانکار ${toman(l.credit)}`}
                          </li>
                        ))}
                      </ul>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
