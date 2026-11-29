# ADR-0005 — مرزهای ماژول و ارتباط بین آن‌ها

- **وضعیت:** Accepted (۲۰۲۶-۱۱-۲۹)
- **مرتبط:** `docs/architecture/01-system-architecture.md`، `docs/architecture/04-backend-architecture.md`

---

## تصمیم

**Modular monolith** با ۱۳ bounded context. هر ماژول:

```
src/modules/<module>/
  domain/          # entities, invariants, state machines — بدون import بیرونی
  application/     # use-cases, orchestration, transaction boundary
  infrastructure/  # repositories (Postgres), adapters
  interface/       # route handlers, server actions, DTOs
  index.ts         # فقط public API این ماژول
```

## قواعد مرز (اجباری)

1. **هیچ ماژول به `domain/` یا `infrastructure/` ماژول دیگر import نمی‌کند.** فقط `index.ts`.
2. **هیچ JOIN بین جدول‌های دو ماژول در repository.** از query interface یا read-model.
3. **ارتباط sync:** فراخوانی interface عمومی (use-case).
4. **ارتباط async:** domain event → pg-boss → handler.
5. **Transaction boundary:** در application layer، نه در domain.

## Domain Events

| Event | ناشر | مصرف‌کننده |
|---|---|---|
| `PlanPublished` | Plan | Recommendation (embed), Discovery (index), Notification |
| `MembershipConfirmed` | Membership | Commerce (ticket), Notification, Recommendation |
| `PaymentVerified` | Commerce | Membership (confirm), Notification, Audit |
| `CheckInRecorded` | CheckIn | Analytics, Recommendation (signal) |
| `FeedbackSubmitted` | Taste | Recommendation (re-embed user) |
| `AccountDeletionRequested` | Identity | همه (anonymize) |

## چرا

- استخراج آیندهٔ سرویس بدون بازنویسی.
- تست هر ماژول مستقل.
- جلوگیری از «big ball of mud».

## پیامدها

- ESLint rule برای import boundaries.
- هر ماژول تست integration مستقل دارد.
- event schema versioned است.
