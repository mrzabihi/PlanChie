# ADR-0009 — لایهٔ AI

- **وضعیت:** Accepted (۲۰۲۶-۱۱-۲۹)
- **مرتبط:** `PROJECT_KNOWLEDGE.md` §11؛ `docs/architecture/03-recommendation-vector-architecture.md`

---

## تصمیم

AI یک **لایهٔ اختیاری** است، نه هستهٔ محصول.

| کاربرد | مجاز؟ | محدودیت |
|---|---|---|
| بازنویسی زبانی توضیح | ✅ | فقط paraphrase؛ منطق تغییر نمی‌کند |
| پیشنهاد عنوان/توضیح در Plan Builder | ✅ | پیشنهاد، نه ذخیرهٔ خودکار |
| دسته‌بندی/برچسب پیشنهادی | ✅ | نیاز به تأیید کاربر |
| تغییر payment/membership/capacity/permission/moderation | ❌ **ممنوع** | — |
| جعل داده (مکان/قیمت/زمان) | ❌ **ممنوع** | — |
| تصمیم نهایی ranking | ❌ | ranking قطعی است؛ AI فقط توضیح |

## قواعد سخت

1. **AI هرگز state را تغییر نمی‌دهد.** فقط پیشنهاد/متن تولید می‌کند.
2. **AI هرگز fact نمی‌سازد.** هر خروجی که به دادهٔ واقعی اشاره کند باید از DB بیاید.
3. **Fallback قطعی:** بدون AI، همهٔ مسیرها کار می‌کنند.
4. **Audit:** هر خروجی AI در `AIOutputAudit` ثبت می‌شود (prompt hash، model، output، تصمیم کاربر).
5. **Hard constraints** هرگز توسط AI نقض نمی‌شوند (AI در ranking نیست).

## Adapter

```
AIAdapter {
  paraphrase(text, locale): string
  suggestTitle(context): string[]
  suggestTags(context): string[]
}
```
- provider-agnostic؛ بدون وابستگی حیاتی.
- timeout + fallback به template ثابت.

## پیامدها

- AI در R7 (اختیاری) فعال می‌شود؛ MVP بدون آن کامل است.
- هر feature که AI دارد، نسخهٔ بدون AI هم دارد.
