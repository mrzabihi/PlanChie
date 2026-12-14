# Landing «چهار اصل» illustrations

Four independent illustrations for the landing section «چهار اصل که عوضشان نمی‌کنیم»
(owner directive 2026-12-14). Each card has its own image, separate from the text and
the card surface — never a section background.

| File | Card id | Purpose | Source (original PNG) | Size |
|---|---|---|---|---|
| `01-privacy-default.webp` | `privacy` | «حریم، پیش‌فرض است» — privacy by default | `Forest Green Privacy Safe Sticker.png` | 720×540 |
| `02-samples-labeled.webp` | `labeled-samples` | «نمونه‌ها برچسب دارند» — samples are labeled | `Cream tag with sage ticket.png` | 720×540 |
| `03-plan-is-core.webp` | `plan-core` | «پلن، واحد اصلی است» — the plan is the core unit | `Plan checklist with camera, coffee, and tent.png` | 720×540 |
| `04-browse-without-signup.webp` | `browse-free` | «بدون ثبت‌نام بگرد» — browse without signup | `Tiny Traveler Through a Stone Arch.png` | 720×540 |

- **Format:** transparent WebP (alpha preserved), downscaled from the 1536×1024 / 1312×1199
  originals in `Visual Identity/Assets/ILLUSTRATION/NO 6/PlanChie-Core-Principles/`.
  Originals are kept in place; these are web-optimized copies.
- **Rendering:** `object-fit: contain`, controlled max-height, `drop-shadow` only — the
  transparent cut-out floats on the card, never cropped.
- **Alt text** is set per card in `apps/web/src/app/(marketing)/page.tsx` (`WHY` array).
- **Lazy-load:** the first card is `eager` (likely in view), the rest `lazy`; width/height
  are pre-set to prevent CLS.
