# ADR-0013 — انتخاب ابزارهای توسعه (R1)

- **وضعیت:** Accepted (۲۰۲۶-۱۱-۲۹)
- **مرتبط:** `docs/architecture/00-README.md` (بخش «تصمیم‌های فنی که در R1 بسته می‌شوند»)

---

## تصمیم

این ADR ابزارهای توسعه را نهایی می‌کند. **هیچ‌کدام معماری را تغییر نمی‌دهند** — همه پشت interface/آداپتور هستند.

| مورد | انتخاب | دلیل |
|---|---|---|
| Package manager | **pnpm 9** (workspace) | سریع، disk-efficient، workspace بالغ |
| Runtime | **Node 22 LTS** (در CI)؛ dev روی Node 20.20.2 موجود | ADR-0001 |
| Framework | **Next.js 15 App Router** + React 19 | ADR-0001 |
| Language | **TypeScript 5.x strict** | ADR-0001 |
| ORM / query builder | **Drizzle ORM + drizzle-kit** | type-safety کامل، SQL کنترل‌شده برای ANN (`<=>`)، بدون runtime magic، migration SQL-first |
| Validation | **Zod** | schema مشترک client/server، parse در مرز |
| Test (unit/integration) | **Vitest** | سریع، ESM-native، سازگار با TS |
| Test (E2E) | **Playwright** | RTL/a11y/PWA/offline قابل تست |
| Lint / format | **ESLint (flat) + Prettier** | استاندارد؛ rule مرز ماژول |
| Logging | **pino** | structured JSON، سریع (ADR-0011) |
| Auth | **custom session در Postgres** | ADR-0003؛ بدون کتابخانهٔ سنگین |
| Password/OTP hash | **argon2id** (OTP: SHA-256 + pepper) | OTP کوتاه‌عمر است؛ session/token با SHA-256 |
| Job queue | **pg-boss** | روی Postgres، بدون Redis اضافه |
| Cache / rate-limit | **Redis** | فقط cache/rate-limit (ADR-0002) |
| Container | **Docker + docker-compose** | dev parity |
| CI | **GitHub Actions** | ADR-0007 |

## چرا Drizzle (نه Prisma)

- Prisma برای ANN (`ORDER BY embedding <=> $1`) نیاز به raw query دارد؛ Drizzle آن را native پشتیبانی می‌کند.
- Drizzle SQL-first است → migration قابل بازبینی، سازگار با expand/contract.
- Prisma engine باینری اضافه دارد؛ Drizzle سبک‌تر و edge-friendly.

## چرا Vitest (نه Jest)

- ESM-native، بدون transform config دردناک، سازگار با Next.js 15.
- سرعت بالاتر برای تست‌های invariant/race.

## پیامدها

- `packages/db` شامل schema + migration + repository base است.
- `packages/core` بدون وابستگی به Drizzle (فقط interface).
- CI: `pnpm lint && pnpm typecheck && pnpm test && pnpm build`.
- هر ابزار جدید نیاز به توجیه + به‌روزرسانی این ADR دارد.
