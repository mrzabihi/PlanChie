# ADR-0004 — مرجعیت برندبوک واقعی

- **وضعیت:** Accepted
- **تاریخ:** ۲۰۲۶-۱۱-۲۹
- **تصمیم‌گیرنده:** مالک محصول (assetها در repo)
- **مرتبط:** `PROJECT_KNOWLEDGE.md` §19؛ `CLAUDE.md`

---

## زمینه

سند برند (`PLANCHIE_GLOBAL_BRAND_VISUAL_IDENTITY_V1.md`) یک پالت «پیشنهادی»
(Amber/Pomegranate/Sage) دارد. اما assetهای واقعی برند در `Visual Identity/IMG_4821.JPG`
و `IMG_4822.JPG` پالت متفاوتی دارند (Cream/Gold/Earth/Ink + Night) و تایپوگرافی
Dana + Vazirmatn.

## تصمیم

**برندبوک واقعی مرجع بصری است** و بر پالت پیشنهادی سند برند اولویت دارد.
پالت پیشنهادی سند فقط برای **رنگ‌های وضعیت** (Pomegranate/Sage/Sky) معتبر می‌ماند.

- پالت Day: Cream `#F6F0E6`، Sand `#E8DCC0`، Gold `#C6A154`، Earth `#6B5F4E`، Ink `#1A1A1A`.
- پالت Night: `#121212`، `#1E1E1E`، `#2E2A25`، Gold `#EAD8A6`.
- تایپوگرافی: Dana (تیتر) + Vazirmatn (متن).
- تگ‌لاین: «برنامه چیه؟ بریم زندگی!»
- Chiyo = نشان زندهٔ location-pin با کلاه بافتنی؛ ۵ حالت در برندبوک.

## پیامدها

- design tokens از برندبوک ساخته می‌شوند، نه از پالت پیشنهادی.
- **SVG برداری لوگو/Chiyo هنوز استخراج نشده** — Missing Asset تا زمان استخراج.
- لوگو محافظت‌شده است؛ بازطراحی بدون تأیید مالک ممنوع.

## معیار بستن

این ADR Accepted است. استخراج SVG = کار باقی‌مانده (R1).
