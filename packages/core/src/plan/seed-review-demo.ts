/**
 * Plan review-workflow demo seed — DEV MODE ONLY (#30).
 *
 * Seeds a handful of in-memory demo plans across the editorial states so the
 * admin review queue (`/admin/review`) is demoable end-to-end:
 *   - 3 `pending_review` (authored by the demo member) → visible in the queue
 *   - 1 `approved` (hosted by the demo admin) → ready for final publish
 *   - 1 `published` (hosted by the demo admin) → archive demo
 *
 * Everything is in-memory, wiped on process exit, and never reaches production.
 * Idempotent: skips if the demo author already hosts any plan.
 */
import { hmac } from "../auth/crypto";
import { devFindUserByIdentifier } from "../auth/dev-store";
import { DEMO_ACCOUNTS, seedMagazineDemo } from "../magazine/seed-demo";
import { devCreatePlan, devListPlansByHost, isDevPlanMode } from "./dev-store";

export function seedReviewDemo(): void {
  if (!isDevPlanMode()) return;

  // Ensures the three demo accounts (author/editor/admin) exist.
  seedMagazineDemo();

  const authorId = devFindUserByIdentifier(hmac(DEMO_ACCOUNTS.author))?.id;
  const adminId = devFindUserByIdentifier(hmac(DEMO_ACCOUNTS.admin))?.id;
  if (!authorId || !adminId) return;

  // Idempotent: the demo author already hosts plans from a previous seed.
  if (devListPlansByHost(authorId).length > 0) return;

  const pending = [
    {
      title: "دورهمی کتاب‌خوانی سه‌شنبه‌ها",
      world: "فرهنگ",
      description: "یک جمع کوچک برای خواندن و گفت‌وگو دربارهٔ کتاب‌های تازه؛ هر هفته یک کتاب.",
    },
    {
      title: "قدم‌زدن عصرگاهی در پارک آب و آتش",
      world: "طبیعت",
      description: "پیاده‌روی سبک عصر جمعه از آب و آتش تا پل طبیعت و برگشت.",
    },
    {
      title: "کارگاه عکاسی موبایل برای مبتدی‌ها",
      world: "هنر",
      description: "دورهمی دوستانه برای یادگرفتن نکات سادهٔ عکاسی با گوشی، همراه با تمرین.",
    },
  ];

  for (const p of pending) {
    devCreatePlan({
      hostId: authorId,
      title: p.title,
      description: p.description,
      world: p.world,
      deliveryMode: "onsite",
      visibility: "public",
      priceModel: "free",
      joinPolicy: "open",
      hostModel: "individual",
      status: "pending_review",
      capacity: 12,
    });
  }

  devCreatePlan({
    hostId: adminId,
    title: "تور کوچک موزهٔ ملی",
    world: "فرهنگ",
    description: "بازدید گروهی از موزهٔ ملی ایران با یک روایت کوتاه برای همراهان.",
    deliveryMode: "onsite",
    visibility: "public",
    priceModel: "free",
    joinPolicy: "open",
    hostModel: "organizer",
    status: "approved",
    capacity: 20,
  });

  devCreatePlan({
    hostId: adminId,
    title: "صبحانهٔ جمعی در باغ کتاب",
    world: "غذا",
    description: "یک صبح شنبهٔ آرام در باغ کتاب؛ صبحانهٔ سبک و گفت‌وگو دربارهٔ کتاب و شهر.",
    deliveryMode: "onsite",
    visibility: "public",
    priceModel: "free",
    joinPolicy: "approval",
    hostModel: "organizer",
    status: "published",
    capacity: 15,
  });
}
