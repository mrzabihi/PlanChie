/**
 * Magazine vertical-slice demo seed — DEV MODE ONLY.
 *
 * Creates three demo accounts (author / editor / admin) and four sample
 * articles with the exact statuses the vertical slice needs to be demoable:
 *   - 3 published (1 in the ویترین hero slot, 2 companions)
 *   - 1 submitted (visible in the editor's review queue)
 *
 * Everything is in-memory, explicitly "نمونه" content, wiped on process exit.
 * Idempotent: if the store already contains articles, it does nothing.
 *
 * Demo logins (any OTP shows as 405405 in dev):
 *   - 09121111003  نویسنده (member author)   → E.164 +989121111003
 *   - 09121111001  سردبیر (curator — review + publish + showcase)
 *   - 09121111002  مدیر (admin — everything)
 *
 * IMPORTANT: identifiers are the E.164 strings the web login form actually
 * sends (`normalizePhone("09121111001", IR)` → "+989121111001"), NOT the
 * local format. The OTP use-cases hash whatever `identifier` they receive,
 * so seeding the local format would create users the login can never match.
 */
import { hmac } from "../auth/crypto";
import { devCreateUser, devFindUserByIdentifier, devSetUserRole } from "../auth/dev-store";
import { devId, devMagazineStore, isDevMagazineMode } from "./dev-store";
import { sanitizeBodyHtml } from "./sanitize";

export const DEMO_ACCOUNTS = {
  /** role: user — the member author (typed 09121111003) */
  author: "+989121111003",
  /** role: curator — review + publish + showcase (typed 09121111001) */
  editor: "+989121111001",
  /** role: admin (typed 09121111002) */
  admin: "+989121111002",
} as const;

const DAY = 24 * 60 * 60 * 1000;

function ensureUser(phone: string, role: "user" | "curator" | "admin", displayName: string): string {
  const hash = hmac(phone);
  const existing = devFindUserByIdentifier(hash);
  if (existing) {
    // A demo account may already exist as a plain "user" because someone
    // logged in with that phone before the seed ran. Promote it to the role
    // the demo needs — otherwise the seeded admin/curator can never act.
    if (existing.role !== role) devSetUserRole(existing.id, role, displayName);
    return existing.id;
  }
  return devCreateUser({ identifierHash: hash, isEmail: false, role, displayName }).id;
}

export function seedMagazineDemo(): void {
  if (!isDevMagazineMode()) return;
  const s = devMagazineStore;

  // Demo accounts are ensured on EVERY call, before the article short-circuit.
  // A user may have logged in with a demo phone before the seed ran, leaving a
  // plain "user" row; ensureUser promotes it. Skipping this when articles
  // already exist would leave the seeded admin/curator unable to act.
  const writerId = ensureUser(DEMO_ACCOUNTS.author, "user", "مهسا — نویسنده عضو");
  const editorId = ensureUser(DEMO_ACCOUNTS.editor, "curator", "تحریریه پلن‌چیه؟");
  const adminId = ensureUser(DEMO_ACCOUNTS.admin, "admin", "مدیر پلن‌چیه؟");

  // Idempotent: anything already in the store means the articles were seeded.
  if (s.articles.size > 0) return;

  const now = Date.now();

  interface Draft {
    authorId: string;
    slug: string;
    contentType: string;
    origin: string;
    title: string;
    lead: string;
    world: string;
    city: string;
    readingMinutes: number;
    planIdeaTitle: string | null;
    planIdeaWorld: string | null;
    planIdeaDescription: string | null;
    bodyHtml: string;
    status: string;
    publishedDaysAgo: number | null; // null → not published yet
  }

  const drafts: Draft[] = [
    {
      authorId: editorId,
      slug: "three-short-walks-in-tehran",
      contentType: "guide",
      origin: "editorial",
      title: "سه مسیر کوتاه برای قدم زدن در تهران",
      lead: "نه کوهنوردی، نه مسیر سنگین؛ سه قدم‌زدن کوتاه وسط شهر که می‌توانی بعدازظهر بروی و قبل از تاریکی برگردی.",
      world: "طبیعت",
      city: "تهران",
      readingMinutes: 4,
      planIdeaTitle: "قدم‌زدن در سه مسیر کوتاه تهران",
      planIdeaWorld: "طبیعت",
      planIdeaDescription: "مسیر بام‌لند تا پارک پردیسان، بعدازظهر پنجشنبه؛ بعدش چای در کافه‌ای سر راه.",
      bodyHtml: `<p>بعضی وقت‌ها لازم نیست «برنامه» چیده شود؛ فقط باید از خانه بیرون بزنیم. این سه مسیر را خودمان رفته‌ایم و زمانش را گرفته‌ایم.</p>
<h2>مسیر اول: بام‌لند تا بلوار دریاچه</h2>
<p>حدود ۴۵ دقیقه قدم زدن آرام، پیاده‌روی پهن و چراغ‌های بلند. برای عصرهای پاییز عالی است.</p>
<blockquote>نکته: بعد از ساعت ۵ عصر خلوت‌تر است و باد خنک از سمت دریاچه می‌وزد.</blockquote>
<h2>مسیر دوم: پارک آب و آتش تا پل طبیعت</h2>
<p>کوتاه‌ترین مسیر این فهرست؛ نیم ساعت. برای اولین قرار یا وقتی حوصله حرف زدن داری.</p>
<ul><li>شروع از سمت اراضی عباس‌آباد</li><li>رسیدن به پل طبیعت قبل از غروب</li><li>برگشتن از مسیر کتاب‌فروشی‌های زیر پل</li></ul>
<h2>مسیر سوم: پردیسان، دور کوچک</h2>
<p>یک ساعت، نیمه‌سایه، پر از صدای پرنده. مسیر دورِ ورودی اصلی را بگیر و خودت را به بلندترین نقطه برسان.</p>
<p>هر سه مسیر با وسایل نقلیه عمومی در دسترس‌اند و نیازی به ماشین ندارند.</p>`,
      status: "published",
      publishedDaysAgo: 3,
    },
    {
      authorId: editorId,
      slug: "tehran-after-six",
      contentType: "article",
      origin: "editorial",
      title: "تهران بعد از ساعت شش",
      lead: "شبِ تهران از کجا شروع می‌شود؟ از چراغ مغازه‌های روشن خیابان ولیعصر، از بوی نون سنگک، یا از اولین آدمی که برایت دست تکان می‌دهد؟",
      world: "شبانه",
      city: "تهران",
      readingMinutes: 6,
      planIdeaTitle: "گشت شبانگاهی ولیعصر تا تجریش",
      planIdeaWorld: "شبانه",
      planIdeaDescription: "پیاده‌روی شبانه از پارک‌وی تا تجریش، توقف برای چای و کیک، برگشت با تاکسی.",
      bodyHtml: `<p>ساعت از شش که بگذرد تهران وارد روایت دیگری می‌شود. این مطلب نگاهی است به همان شهرِ دیگر.</p>
<h2>پیاده‌روی ولیعصر، طولانی‌ترین گالری شهر</h2>
<p>چنارها قدیمی‌تر از خیلی از ساختمان‌ها هستند. شب که می‌شود، سایه‌شان روی آسفالت فیلم می‌سازد.</p>
<h2>کافه‌ها و ویترین‌ها</h2>
<p>بعضی کافه‌ها ساعت ۱۱ شب تازه شلوغ می‌شوند. اگر دلت چای و گفت‌وگو می‌خواهد، این ساعت بهترین است.</p>
<blockquote>گزارشی از یک شب واقعی در مسیر ولیعصر — داده‌ها با پیاده‌روی خودمان جمع شده است.</blockquote>`,
      status: "published",
      publishedDaysAgo: 2,
    },
    {
      authorId: writerId,
      slug: "first-time-alone-at-book-club",
      contentType: "story",
      origin: "member",
      title: "اولین باری که تنها به جمع کتاب‌خوانی رفتم",
      lead: "همه پشت میز همدیگر را می‌شناختند؛ من فقط کتاب را خوانده بودم. یک ساعت بعد، کتاب را بیرون از کیفم هم دیده بودم.",
      world: "فرهنگ",
      city: "تهران",
      readingMinutes: 5,
      planIdeaTitle: "جمع کتاب‌خوانی دوستان",
      planIdeaWorld: "فرهنگ",
      planIdeaDescription: "یک جمع کتاب‌خوانی با دوستان؛ هر نفر یک فصل را معرفی کند، بعد درباره‌اش حرف بزنیم.",
      bodyHtml: `<p>دعوت‌نامه را از روی پوستر برداشتم. هیچ‌کس همراهم نمی‌آمد؛ راستش هیچ‌کس را نپرسیدم.</p>
<h2>ورود</h2>
<p>کنار در ایستادم و نقشه کشیدم: اگر تا پنج دقیقه دیگر کسی سلام نکرد، برمی‌گردم. کسی سلام کرد.</p>
<h2>بحث از صفحه ۴۰ شروع شد</h2>
<p>یکی گفت این جمله را برای همین گوشه دفترش یادداشت کرده. من هم همان جمله را هایلایت کرده بودم.</p>
<p>قبل از رفتن، شماره‌ی سه نفر را گرفتم. هنوز همان جمع، حالا با عنوانِ «جمع سه‌شنبه‌ها» ادامه دارد.</p>
<p>اگر تنها رفتن سخت است، از جایی شروع کن که کتاب، خودش حرف برای گفتن داشته باشد.</p>`,
      status: "published",
      publishedDaysAgo: 1,
    },
    {
      authorId: writerId,
      slug: "seven-in-the-morning-seven-routes",
      contentType: "story",
      origin: "member",
      title: "هفت صبح، هفت مسیر",
      lead: "یک هفته، هفت صبح زود، هفت مسیر مختلف در تهران قبل از شلوغ شدن شهر. کدام مسیر ارزش تکرار دارد؟",
      world: "ماجراجویی",
      city: "تهران",
      readingMinutes: 7,
      planIdeaTitle: "یک هفته صبح‌زود در هفت مسیر تهران",
      planIdeaWorld: "ماجراجویی",
      planIdeaDescription: "هر روز هفت صبح در یک مسیر؛ روز آخر مسیر برنده را انتخاب و با دوستان تکرار می‌کنیم.",
      bodyHtml: `<p>این گزارش در حال تکمیل است — نسخه‌ی کامل بعد از بازبینی منتشر می‌شود.</p>
<p>مسیرهای اولیه: ولنجک، درکه، فرحزاد، لواسان کوچک.</p>`,
      status: "submitted",
      publishedDaysAgo: null,
    },
  ];

  const dayOffset = (daysAgo: number | null) => (daysAgo === null ? null : now - daysAgo * DAY);

  for (const d of drafts) {
    const articleId = devId("mag");
    const versionId = devId("magver");
    const publishedAt = dayOffset(d.publishedDaysAgo);
    s.articles.set(articleId, {
      id: articleId,
      authorId: d.authorId,
      slug: d.slug,
      contentType: d.contentType,
      origin: d.origin,
      mediaFormat: "text",
      status: d.status,
      audience: "public",
      isSponsored: false,
      sponsorName: null,
      title: d.title,
      lead: d.lead,
      coverCredit: null,
      world: d.world,
      city: d.city,
      topic: null,
      readingMinutes: d.readingMinutes,
      currentVersionId: d.status === "published" ? versionId : null,
      pendingVersionId: null,
      planIdeaTitle: d.planIdeaTitle,
      planIdeaWorld: d.planIdeaWorld,
      planIdeaDescription: d.planIdeaDescription,
      publishedAt,
      scheduledFor: null,
      createdAt: (publishedAt ?? now) - 2 * DAY,
      updatedAt: publishedAt ?? now - DAY,
    });
    s.versions.set(versionId, {
      id: versionId,
      articleId,
      versionNo: 1,
      bodyHtml: sanitizeBodyHtml(d.bodyHtml),
      createdBy: d.authorId,
      reviewNote: null,
      internalNote: null,
      createdAt: now - 2 * DAY,
    });
    if (d.status === "published") {
      s.publishedKeys.add(`${articleId}:${versionId}`);
    }
  }

  // Showcase: hero + two companions (only published content can be slotted).
  const bySlug = (slug: string) => [...s.articles.values()].find((a) => a.slug === slug);
  const slots: Array<[string, string, number]> = [
    ["hero", "three-short-walks-in-tehran", 100],
    ["companion_1", "tehran-after-six", 50],
    ["companion_2", "first-time-alone-at-book-club", 30],
  ];
  for (const [slotKey, slug, priority] of slots) {
    const article = bySlug(slug);
    if (!article) continue;
    // One id for both the map key and the row, so slot upserts replace
    // instead of leaving a ghost entry under the old key.
    const slotId = devId("slot");
    s.showcase.set(slotId, {
      id: slotId,
      slotKey,
      articleId: article.id,
      source: "manual",
      priority,
      isActive: true,
      updatedBy: adminId,
      updatedAt: now,
    });
  }
}