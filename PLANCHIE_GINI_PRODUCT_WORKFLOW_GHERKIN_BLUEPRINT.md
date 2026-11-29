# PlanChie? — Gini Product Workflow & Gherkin Blueprint
**سند جامع توسعه محصول | نسخه 1.0 | 28 نوامبر 2026**

- نام فارسی: پلن چیه؟
- نام انگلیسی: PlanChie?
- نوع: پلتفرم سرگرمی، کشف تجربه و ساخت/پیوستن به پلن‌های جمعی
- اولویت اجرایی: پلن‌های حضوری (Onsite)
- مسیر توسعه: Online Plans و سپس Live Interactive Experiences
- مخاطب: سرویس توسعه محصول Gini و تمام ایجنت‌های Product، UX، Engineering، AI/ML، QA، Security، DevOps و Operations

---

# 0. دستور کار Gini

این سند را مرجع اجرایی محصول بدان. سند قبلی `PLANCHIYE_RFP_PRD_MASTER_V2.md` را نیز برای زمینه برند، مجله، Motion، Support، عملیات محتوا و اصول طراحی بخوان. سند حاضر تعریف دقیق‌تر و جدیدتر مالک محصول درباره ماهیت پلتفرم، انواع Plan، عضویت، پرداخت، دعوت خصوصی و مسیر آنلاین است.

**قبل از هر کدنویسی:**
1. کل این سند و سند مادر قبلی را بخوان.
2. Repository، Git status، branchها، remoteها، migrations، deployment، design system، tests و docs را audit کن.
3. هیچ تغییر موجودی را overwrite، reset، delete، rebase، commit یا deploy نکن.
4. تعارض‌ها و ابهام‌ها را در Decision Log و Assumption Register ثبت کن.
5. ابتدا Product Map، Journey Map، Service Blueprint، Domain Model، Permission Matrix، State Machines، Story Map، API/Integration Map، Risk Register و Delivery Plan را ارائه بده.
6. Storyها را بر اساس INVEST بنویس و Acceptance Criteria را با Gherkin مشخص کن.
7. قبل از implementation، blueprint و اولویت‌ها را برای تأیید مالک محصول بفرست.
8. پس از تأیید، هر release را به‌صورت vertical slice اجرا کن؛ هر slice باید end-to-end قابل استفاده، تست‌شده و قابل demo باشد.

**سلسله‌مراتب تصمیم‌ها:** خواسته صریح و جدید مالک در این سند > تصمیم‌های تثبیت‌شده PRD قبلی > شواهد repository برای فهم وضع موجود > پیشنهاد Gini > فرضیات. فرض را حقیقت جا نزن.

---

# 1. تعریف محصول

## 1.1 تعریف یک‌جمله‌ای

**PlanChie? یک پلتفرم کامل سرگرمی است که هر فرد، با هر سلیقه و حال‌وهوایی، بتواند مرتبط‌ترین و نزدیک‌ترین پلن را پیدا کند، خودش پلن بسازد یا به پلن دیگران بپیوندد؛ پلن‌ها می‌توانند حضوری یا آنلاین، عمومی یا خصوصی، رایگان یا پولی باشند.**

## 1.2 وعده اصلی

«هر حال‌وهوا و هر سلیقه‌ای که داری، یک پلن مناسب برای تجربه‌کردن پیدا کن یا خودت بساز؛ تنها نمان، به جمع مناسب بپیوند.»

محصول باید فاصله بین «دلم یک کاری می‌خواهد» تا «در یک تجربه واقعی با آدم‌های مناسب شرکت کردم» را کم کند.

## 1.3 محصول چیست؟
- پلتفرم سرگرمی و تجربه‌یابی چندموضوعی.
- موتور کشف و پیشنهاد پلن‌های مرتبط و نزدیک.
- ابزار ساخت، انتشار و مدیریت Plan.
- بستر عضویت در پلن‌های عمومی و خصوصی.
- زیرساخت رویدادهای رایگان و پولی.
- دعوت اختصاصی از طریق لینک و QR.
- بستر ارتباط مبتنی بر علاقه مشترک و رضایت دوطرفه.
- در آینده، بستر تجربه آنلاین و پخش زنده تعاملی.

این محصول صرفاً سایت فهرست رویداد، بلیت‌فروشی، وبلاگ، شبکه اجتماعی عمومی یا چت‌بات نیست.

## 1.4 Plan چیست؟
Plan واحد اصلی تجربه جمعی است. Plan فقط یک Event listing نیست؛ هدف، میزبان، شرکت‌کنندگان، زمان، مکان یا بستر آنلاین، ظرفیت، قیمت، دسترسی، قوانین، اطلاع‌رسانی، وضعیت حضور و تجربه پس از اجرا را دربر می‌گیرد.

ابعاد Plan مستقل‌اند و نباید با هم اشتباه شوند:

| بُعد | مقدار |
|---|---|
| Delivery Mode | Onsite / Online / Hybrid |
| Visibility | Public / Private |
| Price Model | Free / Paid |
| Join Policy | Open Join / Approval Required / Invite Only |
| Host Model | Individual / Organizer / Organization |
| Lifecycle | Draft / Published / Full / In Progress / Completed / Cancelled / Archived |
| Format | One-time / Recurring (نیازمند تصمیم مستقل) |

Private الزاماً Paid نیست؛ Public الزاماً Free نیست؛ Paid الزاماً Approval Required نیست. تمام ترکیب‌های معتبر باید در مدل داده و تست پوشش داده شوند. Hybrid در مدل قابل توسعه باشد، اما تا تعریف عملیات و UX فعال نشود.

## 1.5 مسیر اصلی محصول امروز
`Discover → Plan Detail → Create or Join → Payment/Approval → Confirmed Membership → Prepare → Attend → Check-in → Feedback → Better Recommendations`

## 1.6 چشم‌انداز آینده
یک نفر بتواند در یک Online Plan با دوربین خود پخش زنده را آغاز کند؛ بقیه با دسترسی معتبر تماشا کنند، reaction بدهند و Moderatorهای مجاز تعاملات را مدیریت کنند. این چشم‌انداز در معماری دیده شود اما توسعه Live نباید تحویل هسته حضوری را عقب بیندازد.

---

# 2. اهداف، Non-goals و سنجه‌ها

## 2.1 اهداف نسخه اول
- کشف پلن‌های مرتبط و نزدیک.
- ساخت و انتشار Plan حضوری.
- Public/Private و Free/Paid.
- Join آزاد یا درخواست تأیید.
- لینک و QR اختصاصی برای Private Plan.
- پرداخت معتبر و صدور بلیت.
- مدیریت ظرفیت و جلوگیری از overselling.
- داشبورد Host.
- Check-in و ثبت حضور.
- feedback پس از رویداد.
- Recommendation پایه قابل توضیح.

## 2.2 اهداف بعدی
- Taste Profile با رضایت.
- کشف جمع‌ها/افراد با علاقه مشترک.
- ارتباط دوطرفه و گروه‌های علاقه‌محور.
- ابزار Organizer و عملیات حرفه‌ای.
- Online Plans.
- Live streaming، reaction و moderation.

## 2.3 خارج از MVP
- Live streaming عمومی در مقیاس بالا.
- تماس ویدیویی چندنفره.
- Social feed عمومی و follower graph به‌عنوان هسته.
- DM نامحدود.
- Split payment.
- بازار resale بلیت.
- Recommendation deep learning از روز اول.
- Hybrid عملیاتی کامل تا تعریف دقیق.
- تشخیص ویژگی‌های حساس افراد.
- loyalty پیچیده.

## 2.4 North Star
**تعداد مشارکت‌های واقعی و معتبر تکمیل‌شده در پلن‌ها در هر هفته** (Verified Completed Participations / Week)، تفکیک‌شده بر اساس Onsite/Online، Free/Paid، Public/Private و نوع Host.

## 2.5 Metrics
- Activation: اولین پیشنهاد مرتبط، اولین Save/Join/Create، زمان تا اولین ارزش.
- Discovery: impression→detail، detail→join، zero-result، پیشنهاد نامرتبط، freshness.
- Conversion: join→checkout، payment verified، membership confirmed، refund.
- Participation: check-in، attendance، no-show، cancellation، رضایت.
- Recommendation: Precision/Recall@K، NDCG@K، diversity، novelty، coverage، hard-constraint violation (هدف صفر).
- Trust: private access incidents، fraud، duplicate QR، safety reports، privacy incidents.
- Business: organizer activation/retention، GMV و net revenue پس از تعریف مدل مالی.

---

# 3. Actors و Permission Model

## 3.1 نقش‌ها
**Guest:** مشاهده Public Plan و محتوای عمومی؛ برای Join/Create/Payment/Connection احراز هویت متناسب لازم است.

**Member/Participant:** مدیریت پروفایل و علایق، کشف، Save، Join/Leave، مشاهده بلیت، check-in و feedback.

**Host/Plan Creator:** ساخت/ویرایش Plan، تنظیم visibility/price/capacity، مدیریت درخواست‌ها، دعوت، اطلاع‌رسانی، check-in و تکمیل/لغو.

**Co-host/Staff:** عملیات محدود بر اساس grant؛ پیش‌فرض به اطلاعات مالی یا تغییر مالکیت دسترسی ندارد.

**Moderator:** مدیریت رفتار/گزارش در محدوده مجوز. در Live آینده می‌تواند پیام را حذف، کاربر را mute/timeout/remove کند و موارد را escalate کند.

**Organizer/Organization:** صفحه سازمانی، اعضای تیم، نقش‌ها و پلن‌های سازمانی.

**Curator/Editorial:** بررسی داده و محتوا؛ دسترسی به Memory خصوصی یا پرداخت پیش‌فرض ندارد.

**Support Agent:** دسترسی حداقلی برای حل تیکت.

**Platform Admin / Trust & Safety:** مدیریت abuse، dispute، تعلیق و دسترسی؛ عملیات حساس با audit.

**External Actors:** Payment Provider، SMS/Email/Push Provider، Map Provider و Live Media Provider از طریق adapter.

## 3.2 نقش per-Plan
یک نفر می‌تواند در Plan A شرکت‌کننده و در Plan B میزبان باشد. نقش global جای نقش scoped به Plan را نگیرد.

## 3.3 ماتریس مجوز خلاصه

| عملیات | Guest | Participant | Host | Co-host | Moderator | Admin |
|---|---|---|---|---|---|---|
| مشاهده Public | بله | بله | بله | بله | بله | بله |
| مشاهده Private | با دعوت/مجوز | اگر مجاز | بله | با grant | با grant | فقط مسیر audit |
| ساخت Plan | خیر | بله | بله | طبق grant | خیر | بله |
| ویرایش Plan | خیر | خیر | بله | طبق grant | خیر | کنترل‌شده |
| مشاهده اطلاعات پرداخت دیگران | خیر | خیر | حداقل لازم | خیر پیش‌فرض | خیر | محدود/audit |
| Check-in | خیر | بلیت خود | بله | با grant | با grant | پشتیبانی/audit |

تمام APIها و server actions باید object-level authorization داشته باشند؛ مخفی‌کردن دکمه در UI امنیت نیست.

---

# 4. Domain Model و قواعد پایه

## 4.1 Bounded Contexts
Identity، Profile/Taste، Plan Management، Discovery، Recommendation، Membership/Invitations، Ticketing/Payments، Check-in، Social Connections، Notifications، Organizer، Trust/Safety، Editorial/Catalog، Analytics، Online Session/Live و Admin/Support.

این‌ها ابتدا مرزهای منطقی یک modular monolith هستند؛ microservice زودهنگام ممنوع.

## 4.2 موجودیت‌های اصلی
- `User`
- `UserPreference`
- `Plan`
- `PlanLocation`
- `PlanSchedule`
- `PlanMembership`
- `JoinRequest`
- `Invitation`
- `Order`
- `Payment`
- `Ticket`
- `CheckIn`
- `PlanMedia`
- `PlanReport`
- `SocialConnection`
- `UserFeedback`
- `RecommendationRequest`
- `RecommendationImpression`
- `RecommendationAction`
- `Organizer`
- `Organization`
- `OrganizationMember`
- `AuditLog`
- آینده: `OnlineSession`, `SessionRole`, `LiveInteraction`

### Plan fields (conceptual)
`id, host_id, title, summary, description, categories, tags, mode, visibility, price_model, join_policy, status, starts_at, ends_at, timezone, capacity, min/max_participants, currency, price_amount, location_id, online_access_ref, age_policy, accessibility, cancellation_policy, rules, published_at, created_at, updated_at`

### Invitation fields
`id, plan_id, created_by, token_hash, scope, max_uses, uses_count, expires_at, revoked_at`

### Membership fields
`id, plan_id, user_id, role, status, joined_at, cancelled_at, source, attendance_status`

### Payment fields
`id, order_id, user_id, plan_id, amount, currency, provider, provider_reference, status, idempotency_key, verified_at, refunded_amount`

## 4.3 Invariants
- ظرفیت منفی یا عضویت بیشتر از ظرفیت ممکن نباشد.
- یک user در یک Plan بیش از یک membership فعال نداشته باشد.
- Paid membership بدون تأیید معتبر server-side نهایی نشود؛ استثنای comped فقط با reason و audit.
- Free membership به Payment نیاز ندارد.
- invitation revoked/expired قابل استفاده نیست.
- Private Plan در search/sitemap/public preview افشا نشود.
- آدرس دقیق Private تا زمان مجاز نمایش داده نشود.
- Cancelled/Completed Plan Join جدید نپذیرد.
- check-in فقط برای ticket/membership معتبر و همان Plan.
- SocialConnection فقط با consent دوطرفه Active شود.
- impression با join یا attendance اشتباه نشود.
- Host نمی‌تواند payment را خودش Verified کند.
- تمام تغییرهای حساس audit شوند.

---

# 5. End-to-End Workflows

## WF-01 — Participant Journey
1. ورود به Home/Discover به‌صورت Guest یا Member.
2. انتخاب intent یا مشاهده Recommendation.
3. اعمال زمان، مکان، بودجه، دسته و mode.
4. بازکردن Plan Detail.
5. بررسی Host، زمان، مکان، قیمت، ظرفیت و policy.
6. Join آزاد، ارسال درخواست یا Checkout.
7. تأیید Membership و دریافت ticket/confirmation.
8. دریافت reminder و اطلاعات اجرا.
9. حضور و check-in.
10. ثبت feedback/Memory.
11. بهبود پیشنهادها با consent.

## WF-02 — Host Journey
1. ورود.
2. Create Plan.
3. انتخاب Onsite/Online.
4. تکمیل اطلاعات، تاریخ، مکان، ظرفیت.
5. انتخاب Free/Paid.
6. انتخاب Public/Private.
7. انتخاب Open/Approval/Invite-only.
8. تعریف قوانین، safety و cancellation.
9. Preview و validation.
10. Publish یا Save Draft.
11. Share link/QR.
12. مدیریت joins، payments، اعضا و پیام‌ها.
13. Check-in.
14. Complete/Cancel و مشاهده گزارش.

## WF-03 — Private Invite
`Host creates Private Plan → Generate scoped invitation → Create share URL + QR → Guest opens/scans → Server validates token → Access policy → Preview allowed fields → Auth if required → Join/Payment → Membership confirmed`

لینک و QR دو نمایش از یک Invitation هستند؛ سیستم مستقل نساز.

## WF-04 — Paid Join
`Select ticket → Server validates price/capacity → Create expiring Order hold → Initiate provider payment → Provider webhook/callback → Verify signature/reference/amount/currency → Atomic finalize → Confirm membership → Issue ticket → Notify`

در timeout یا callback دیررس، reconciliation لازم است. پرداخت موفق بدون عضویت باید در recovery queue قرار گیرد؛ عضویت بدون پرداخت معتبر ممنوع؛ retry با idempotency؛ hold آزادسازی کنترل‌شده.

## WF-05 — Online Live آینده
`Online Plan → Membership → Session scheduled → Host starts broadcast → Ingest/transcode/delivery → Viewer playback → Reactions/chat → Moderator actions → Host ends → Retention/replay policy`

---

# 6. User Story Standard و Gherkin

## 6.1 قالب استاندارد Story

```yaml
id: PLAN-XXX
epic: Plan Management
title: short user-value title
actor: Participant
story: "As a ..., I want ..., so that ..."
user_problem: ...
business_value: ...
preconditions: []
trigger: ...
main_flow: []
alternate_flows: []
business_rules: []
acceptance_criteria: []
gherkin_feature: ...
permissions: []
data_entities: []
analytics_events: []
dependencies: []
non_functional_requirements: []
edge_cases: []
priority: P0
release_target: MVP
estimate: unset
open_questions: []
```

## 6.2 INVEST
Story باید تا حد امکان Independent، Negotiable، Valuable، Estimable، Small و Testable باشد. Story ارزش کاربر را می‌گوید؛ Task کار مهندسی است؛ Gherkin رفتار قابل مشاهده را مشخص می‌کند.

## 6.3 قواعد Gherkin
- یک Feature در هر فایل `.feature`.
- Rule برای business ruleهای هم‌خانواده.
- Given = context، When = event/action، Then = observable outcome.
- Scenario معمولاً ۳ تا ۵ step اصلی؛ سناریوی طولانی split شود.
- جزئیات UI/implementation در Gherkin نیاید.
- Then رفتار قابل مشاهده را بررسی کند، نه صرفاً DB internals.
- Scenario Outline برای مثال‌های پارامتری.
- Background کوتاه.
- happy path کافی نیست؛ denial، failure، boundary، retry و race condition نیز لازم‌اند.
- Gherkin باید executable باشد یا به‌صراحت specification-only برچسب بخورد.

## 6.4 اولویت
P0: هسته، امنیت، پول، دسترسی و صحت عضویت.  
P1: تجربه کامل MVP/پایلوت.  
P2: بهبود پس از اثبات هسته.  
P3: آینده/اختیاری.

## 6.5 Definition of Ready
Actor/value، workflow، business rules، acceptance criteria، error/edge cases، dependencies، analytics و design/API contract لازم روشن باشند؛ ابهام‌های باز برچسب بخورند.

## 6.6 Definition of Done
Acceptance criteria پاس؛ تست خودکار؛ authorization تست؛ loading/empty/error؛ accessibility؛ analytics؛ no PII/secret leak؛ docs؛ observability؛ migration/rollback؛ demo و پذیرش Product Owner.

---

# 7. Epics، User Stories و Acceptance Criteria

## EPIC 01 — Guest، Authentication و Account

**هدف:** شروع آسان، بدون اجبار به ثبت‌نام برای کشف عمومی و بدون تضعیف امنیت عملیات حساس.

Stories:
- AUTH-001: به‌عنوان Guest می‌خواهم Public Plan را بدون ثبت‌نام ببینم.
- AUTH-002: هنگام Join به ورود هدایت شوم و بعد از ورود به همان Plan برگردم.
- AUTH-003: با روش احراز هویت پشتیبانی‌شده وارد شوم.
- AUTH-004: نشست‌ها و خروج از حساب را مدیریت کنم.
- AUTH-005: consent موقعیت، personalization و notification را جداگانه کنترل کنم.
- AUTH-006: حذف/غیرفعال‌سازی حساب و پیامدها را ببینم.

```gherkin
Feature: Guest discovery and account continuity
  Rule: Public discovery does not require an account

  Scenario: Guest opens a public plan
    Given a published public plan exists
    And I am not signed in
    When I open the plan page
    Then I should see its public details
    And I should not see private participant information
    And I should not be forced to create an account

  Scenario: Guest starts joining a plan
    Given I am viewing a joinable public plan
    And I am not signed in
    When I choose to join
    Then I should be asked to authenticate
    And the intended plan and join action should be preserved
    When authentication succeeds
    Then I should return to the same plan and continue joining

  Scenario: User declines optional personalization
    Given I have signed in
    When I decline personalization consent
    Then core discovery and participation should remain available
    And consent-dependent behavioral signals should not be used
```

Edge cases: OTP/link expired, reused token, existing account, suspended account, session expiry during checkout, invitation token invalid after auth.

## EPIC 02 — Onboarding و Taste Seed

Stories:
- TASTE-001: انتخاب علاقه‌های اولیه برای پیشنهاد بهتر.
- TASTE-002: Skip کردن onboarding.
- TASTE-003: انتخاب mode حضوری/آنلاین.
- TASTE-004: تنظیم بودجه و شعاع ترجیحی.
- TASTE-005: ویرایش/حذف علایق.
- TASTE-006: تشخیص علاقه صریح از علاقه استنباطی.

```gherkin
Feature: Taste onboarding
  Scenario: User selects interests
    Given I have created an account
    When I select outdoor activities and live music
    And I save my preferences
    Then my explicit taste profile should contain those interests
    And eligible recommendations should use them

  Scenario: User skips onboarding
    Given I have created an account
    When I skip interest selection
    Then I should reach the product
    And the system should not invent my interests
    And contextual recommendations should remain available

  Scenario: User revokes personalization consent
    Given behavioral signals are used for personalization
    When I revoke consent
    Then future recommendations should stop using those signals
    And manual filters should remain available
```

## EPIC 03 — Discover، Search و Browse

Stories:
- DISC-001: دیدن پلن‌های نزدیک.
- DISC-002: انتخاب دستی شهر/محله بدون location permission.
- DISC-003: فیلتر دسته، تاریخ، قیمت، فاصله و mode.
- DISC-004: تشخیص Full/Cancelled/Expired.
- DISC-005: جست‌وجوی فارسی با نیم‌فاصله، املای جایگزین و عبارت طبیعی.
- DISC-006: پیشنهاد جایگزین در no-result.
- DISC-007: Private Plan در جست‌وجوی عمومی ظاهر نشود.
- DISC-008: Online Plans بدون location قابل کشف باشند.

```gherkin
Feature: Discover plans
  Rule: Private plans are not publicly discoverable

  Scenario: Search does not expose a private plan
    Given a private plan matches my search terms
    And I have no valid invitation
    When I search for plans
    Then the private plan should not appear
    And its title and location should not leak through autocomplete

  Scenario: User denies location permission
    Given I have not granted precise location access
    When I open nearby discovery
    Then I should be offered manual area selection
    And online plans should remain discoverable

  Scenario: No exact results
    Given no joinable plans match my hard filters
    When discovery results are generated
    Then I should see a no-results state
    And I may be offered relaxed filters
    But hard constraints must not be silently changed
```

Search requirements: Persian character normalization، نیم‌فاصله، synonym، typo tolerance، filters جدا از ranking، sponsored label روشن، عدم افشای Private.

## EPIC 04 — Recommendation Engine (قلب محصول)

### Context inputs
زمان/بازه تاریخ، مدت، location یا محدوده دستی، تعداد نفر، دسته، mood، بودجه، mode، mobility، accessibility، age restrictions، join policy و taste signals با consent.

### Pipeline
**A. Intent Understanding:** parse فارسی؛ استخراج slotها؛ تفکیک hard constraint از preference؛ confidence per slot؛ سؤال فقط برای ابهام حیاتی.

**B. Candidate Generation:** Planهای فعال، دسته/World، location، time، explicit interest، behavioral signals با consent، editorial picks و social affinity مجاز.

**C. Hard Filtering:** حذف Plan لغو/منقضی، join بسته، ظرفیت صفر، بودجه بالاتر از سقف سخت، mode ناسازگار، فاصله بیش از حد صریح، age/accessibility ناسازگار، Private بدون مجوز، safety suspended، داده ضروری stale، کاربر block شده یا عضویت فعال تکراری.

**D. Ranking:** intent/category، taste، time fit، travel friction، budget/value، capacity confidence، trust/quality، social affinity مجاز، freshness، novelty/diversity، organizer reliability و popularity با کنترل bias.

**E. Re-ranking:** تنوع دسته/برگزارکننده، جلوگیری از تکرار، freshness، exposure fairness، sponsored slots جدا، جلوگیری از popularity feedback loop.

**F. Feasibility:** زمان سفر، buffer، ساعات، مجموع هزینه، duration، capacity و عدم قطعیت.

**G. Explanation:** دلیل واقعی و قابل استناد؛ verified fact از estimate جدا؛ هیچ دلیل ساختگی.

**H. Feedback:** impression، open، save، join، purchase، cancel، attend، complete، rating، hide و report؛ همه با schema/version/consent.

Stories:
- REC-001: بیان خواسته با فارسی طبیعی.
- REC-002: پیشنهاد مطابق زمان، بودجه، فاصله و party size.
- REC-003: انتخاب اولویت نزدیک‌تر/مرتبط‌تر/ارزان‌تر/محبوب‌تر.
- REC-004: فهم دلیل پیشنهاد.
- REC-005: Hide و ثبت علت.
- REC-006: دریافت پیشنهاد بدون history.
- REC-007: خاموش‌کردن personalization.
- REC-008: تنوع نتیجه.
- REC-009: اعتبارسنجی دوباره قیمت/ظرفیت پیش از Join.
- REC-010: رساندن Plan Host به مخاطب مناسب.
- REC-011: audit دلیل ranking و نسخه الگوریتم.

```gherkin
Feature: Context-aware plan recommendations
  Rule: Hard constraints must never be violated

  Scenario: Budget ceiling
    Given I set my maximum budget to 500000 IRR
    And a plan costs 700000 IRR
    When recommendations are generated
    Then that plan must not appear in eligible results
    And popularity or sponsorship must not override the budget

  Scenario: Private plan exclusion
    Given a private plan matches my interests and location
    And I have no valid invitation
    When recommendations are generated
    Then the private plan must not be returned

  Scenario: Explain a recommendation
    Given a plan is recommended because it matches my selected interest
    When I inspect its recommendation reason
    Then the matching interest should be identified
    And verified facts should be distinguished from estimates

  Scenario: Cold-start
    Given I have no interaction history
    And I have not provided taste preferences
    When I request nearby plans
    Then contextual, quality, availability and diversity signals may be used
    And the system must not claim to know my personal taste

  Scenario: Hide a recommendation
    Given a public plan is recommended to me
    When I mark it as not interested
    Then the feedback reason should be recorded
    And future recommendations should respect it
    But direct public search may still show the plan
```

### Evaluation
Golden set فارسی، hard-constraint tests، offline ranking metrics، shadow mode، A/B با guardrails، cold-start/low-supply segments، diversity audit، versioning و rollback. Deep learning فقط بعد از event quality و label کافی؛ ابتدا baseline rule-based و قابل تکرار.

## EPIC 05 — Plan Detail و تصمیم Join

Stories:
- DETAIL-001: دیدن همه اطلاعات ضروری پیش از Join.
- DETAIL-002: دیدن قیمت نهایی و refund policy.
- DETAIL-003: دیدن هویت/اعتبار Host.
- DETAIL-004: دیدن ظرفیت و Join policy.
- DETAIL-005: مخفی‌ماندن مکان دقیق Private.
- DETAIL-006: تشخیص داده verified، ثبت‌شده توسط Host یا estimate.
- DETAIL-007: Save/Share بدون عضویت.

اطلاعات صفحه: عنوان، توضیح، دسته، Host، mode، تاریخ/ساعت/timezone، مدت، location/access، قیمت و fee breakdown، capacity، join policy، سن/دسترسی، cancellation/refund، safety/rules، freshness، CTA مناسب.

```gherkin
Feature: Plan detail transparency
  Scenario: User reviews a paid plan
    Given a published paid plan has a price and refund policy
    When I open its detail page
    Then I should see the total price before checkout
    And I should see cancellation terms
    And I should see the host and schedule

  Scenario: Private location is protected
    Given a private onsite plan hides its exact meeting point
    And I am not an authorized participant
    When I open the plan preview
    Then I should see only permitted location details
    And the exact address should remain hidden

  Scenario: Critical data is stale
    Given critical schedule data is past its verification threshold
    When the plan is displayed
    Then it must not be labeled recently verified
    And join must be blocked or warned according to policy
```

## EPIC 06 — Create Plan

### Wizard
1. Mode: Onsite/Online (Hybrid فقط در صورت فعال بودن).
2. Basics: title، summary، description، category، tags، cover.
3. Schedule: date، start/end، timezone، capacity، join deadline، cancellation deadline.
4. Location/Online access: onsite location/meeting point/address visibility؛ online provider/session link امن و عدم افشای عمومی.
5. Price: Free/Paid، currency، amount، fee/tax، ticket tiers، comped allocation.
6. Privacy: Public/Private، Open/Approval/Invite-only، invitation policy.
7. Rules & Safety: age، equipment، difficulty، risks، weather/cancellation، accessibility، code of conduct.
8. Preview/Validation/Publish یا Draft.

Stories:
- CREATE-001: ساخت Plan حضوری.
- CREATE-002: ساخت Plan آنلاین.
- CREATE-003: عنوان، توضیح، دسته و media.
- CREATE-004: زمان، timezone، duration و capacity.
- CREATE-005: نمایش عمومی/مخفی مکان.
- CREATE-006: Free/Paid.
- CREATE-007: Public/Private.
- CREATE-008: Open/Approval/Invite-only.
- CREATE-009: Preview.
- CREATE-010: Save Draft و ادامه بعدی.
- CREATE-011: مدیریت تغییرات مهم پس از انتشار.
- CREATE-012: افزودن Co-host با permission محدود.

```gherkin
Feature: Create and publish a plan
  Rule: Visibility and price model are independent

  Scenario Outline: Configure plan access and price
    Given I am creating a plan
    When I choose visibility "<visibility>"
    And I choose price model "<price_model>"
    Then both settings should be stored independently

    Examples:
      | visibility | price_model |
      | public     | free        |
      | public     | paid        |
      | private    | free        |
      | private    | paid        |

  Scenario: Publish valid onsite plan
    Given I provided title, schedule, location and join policy
    And validation succeeds
    When I publish the plan
    Then it should become available according to its visibility
    And its lifecycle state should be Published

  Scenario: Invalid schedule
    Given the end time is earlier than the start time
    When I attempt to publish
    Then publication should be blocked
    And the schedule error should be explained

  Scenario: Save incomplete draft
    Given required publication fields are missing
    When I save as draft
    Then the draft should be stored
    And it should not appear in public discovery
```

Validation: title/category، valid schedule/timezone، positive capacity یا unlimited policy، Paid amount>0، Private invitation policy، Onsite location، Online secure access.

## EPIC 07 — Private Link و QR

Workflow: Host creates Private Plan → Invitation scoped token → URL + QR → Guest opens/scans → server validates → preview policy → auth if required → join/payment → membership.

Scopes: `VIEW_ONLY`, `JOIN`, `JOIN_AND_PAY`, `HOST_ASSIGNED`. Ticket check-in credential کاملاً جداست.

Stories:
- INV-001: ساخت لینک خصوصی.
- INV-002: ساخت QR از همان invitation.
- INV-003: expiry/revoke/regenerate.
- INV-004: محدودیت max uses.
- INV-005: مشاهده آمار استفاده در حد مجاز.
- INV-006: Guest با لینک معتبر وارد شود.
- INV-007: پیام امن برای لینک نامعتبر.
- INV-008: scan QR با موبایل.
- INV-009: لغو فوری لینک افشاشده.

```gherkin
Feature: Private plan invitations
  Scenario: Authorized guest opens invitation
    Given a private plan has an active invitation with JOIN scope
    When I open its URL
    Then the system should validate the invitation
    And show only permitted plan details
    And keep the plan absent from public search

  Scenario: Expired invitation
    Given an invitation has expired
    When I open its URL
    Then access should be denied
    And private details should not be revealed
    And I should be told to request a new invitation

  Scenario: Host revokes a leaked link
    Given an invitation is active
    When the host revokes it
    Then future uses should fail
    And existing confirmed memberships should remain unchanged

  Scenario: QR and URL share the same authorization
    Given an active invitation has a share URL
    When I scan its QR
    Then I should reach the same invitation context
    And identical authorization rules should apply
```

Security: token entropy بالا، ذخیره hash، no token in logs/analytics/referrer، rate limit، revoke/rotate، no indexing، no open redirect. QR دعوت و QR بلیت یکی نیستند.

## EPIC 08 — Free Join و Membership

Stories:
- JOIN-001: Join رایگان و آزاد.
- JOIN-002: درخواست عضویت در Approval Required.
- JOIN-003: مشاهده status.
- JOIN-004: notification پس از approval.
- JOIN-005: Leave طبق policy.
- JOIN-006: جلوگیری از membership تکراری.
- JOIN-007: مدیریت Full/Waitlist.
- JOIN-008: Host درخواست‌ها را بررسی کند.
- JOIN-009: رد محترمانه و شفاف.

```gherkin
Feature: Free plan membership
  Scenario: Join free open plan
    Given a published free plan has available capacity
    And its policy is Open Join
    And I am authenticated
    When I request to join
    Then my membership should be confirmed
    And capacity should decrease exactly once
    And I should receive confirmation

  Scenario: Approval required
    Given a free plan requires host approval
    When I request to join
    Then a pending request should be created
    And I should not count as confirmed attendee
    When the host approves
    Then my membership should become confirmed

  Scenario: Last seat race
    Given only one place remains
    And two users join concurrently
    When both requests are processed
    Then at most one membership should be confirmed

  Scenario: Duplicate join
    Given I already have active membership
    When I submit join again
    Then no second active membership should be created
    And my existing status should be returned
```

Waitlist اختیاری؛ اگر فعال شد، order شفاف، offer expiry، hold کوتاه و audit تغییر اولویت لازم است.

## EPIC 09 — Paid Join، Order، Payment و Ticket

Workflow: select ticket/quantity → server validates price/capacity → expiring Order hold → provider payment → signed webhook → verify reference/amount/currency → atomic finalize → membership confirmed → ticket issued → receipt/notification.

Order states:
`Created → Held → AwaitingPayment → Paid → Fulfilled`
یا `Failed / Expired / Cancelled`
Recovery: `PaymentReceivedButNotFulfilled → ReconciliationRequired → Fulfilled/Refunded/ManualReview`

Payment states:
`Pending → Verified → PartiallyRefunded → Refunded`
یا `Failed / Expired / Cancelled / Disputed`

Ticket:
`Issued → CheckedIn` یا `Cancelled / Refunded / Revoked`.

Stories:
- PAY-001: مشاهده مبلغ نهایی.
- PAY-002: انتخاب ticket type/quantity.
- PAY-003: پرداخت امن.
- PAY-004: membership/ticket پس از تأیید واقعی.
- PAY-005: فهم failure/pending.
- PAY-006: refund request.
- PAY-007: Host خلاصه فروش را ببیند، نه داده حساس پرداخت.
- PAY-008: Admin تراکنش orphan را reconcile کند.
- PAY-009: receipt/history.

```gherkin
Feature: Paid plan checkout
  Rule: Payment is verified server-side

  Scenario: Successful payment
    Given a paid plan has available capacity
    And I have an active order hold
    When the provider confirms the exact amount and currency
    And the server verifies the notification
    Then payment should become verified
    And membership should be confirmed exactly once
    And one ticket should be issued

  Scenario: Browser claims success without provider verification
    Given an order is awaiting payment
    When my browser returns with a success query parameter
    But no valid provider confirmation exists
    Then payment must not be marked verified
    And membership must not be confirmed

  Scenario: Duplicate webhook
    Given payment has already been verified
    When the same callback arrives again
    Then processing should be idempotent
    And no duplicate ticket or capacity consumption should occur

  Scenario: Payment arrives after hold expiry
    Given my order hold has expired
    When the provider reports payment success
    Then the system must not oversell
    And reconciliation policy must fulfill only if capacity is safe
    Or initiate refund/manual review

  Scenario: Eligible refund
    Given I have a verified ticket
    And cancellation policy allows refund
    When I request cancellation
    Then eligible refund amount should be calculated
    And payment/ticket states should change only after provider confirmation
```

Controls: price snapshot، provider reference uniqueness، idempotency، signature validation، replay protection، atomic hold، refund ledger، reconciliation، audit. No card data unless compliant provider vault and legal review. Commission/payout model remains Open Decision.

## EPIC 10 — Host Dashboard

Stories:
- HOST-001: دیدن همه Planهای ساخته‌شده.
- HOST-002: status/capacity.
- HOST-003: edit.
- HOST-004: مدیریت اعضا و requests.
- HOST-005: ارسال announcement.
- HOST-006: reschedule/cancel.
- HOST-007: افزودن co-host.
- HOST-008: check-in.
- HOST-009: گزارش پس از رویداد.

```gherkin
Feature: Host manages a published plan
  Scenario: Update non-critical description
    Given I am the authorized host
    When I update the description
    Then the change should be saved
    And membership/payment records should remain unchanged

  Scenario: Material schedule change
    Given participants have confirmed memberships
    When I change the event date
    Then the change should be marked material
    And affected participants should be notified
    And configured cancellation/refund options should be available

  Scenario: Unauthorized edit
    Given I am not host or authorized co-host
    When I attempt to edit the plan
    Then access should be denied
    And no data should change
```

## EPIC 11 — Check-in و Attendance

Workflow: authorized staff opens scanner → scan ticket QR → validate ticket/plan/status → valid/already used/wrong plan/refunded/invalid → record attendance → update host view.

Stories:
- CHECK-001: Participant بلیت QR ببیند.
- CHECK-002: Host ورود را تأیید کند.
- CHECK-003: Staff بدون دسترسی مالی check-in کند.
- CHECK-004: duplicate scan تشخیص داده شود.
- CHECK-005: refunded/cancelled ticket رد شود.
- CHECK-006: Host حضور و no-show را ببیند.
- CHECK-007: بررسی offline check-in برای اینترنت ضعیف.

```gherkin
Feature: Event check-in
  Scenario: Valid ticket
    Given a valid issued ticket belongs to this plan
    And I am authorized check-in staff
    When I scan the QR
    Then the ticket should be checked in
    And attendance should be recorded
    And a clear success result should appear

  Scenario: Duplicate scan
    Given the ticket is already checked in
    When I scan it again
    Then the system should report already used
    And no second attendance record should be created

  Scenario: Ticket belongs to another plan
    Given a valid ticket belongs to a different plan
    When I scan it here
    Then check-in should be rejected
    And unrelated personal data should not be exposed
```

Offline Open Decision: signed credential، device authorization، local duplicate detection، offline batch و sync conflict. سرور secret در scanner قرار نگیرد؛ تست واقعی روز اجرا الزامی.

## EPIC 12 — Cancellation، Reschedule و Refund

Stories:
- CANCEL-001: دیدن اثر مالی/عضویتی قبل از لغو.
- CANCEL-002: دریافت اعلان لغو/تغییر.
- CANCEL-003: مسیر refund در لغو Host.
- CANCEL-004: امکان انصراف در تغییر اساسی.
- CANCEL-005: ثبت دلیل لغو.
- CANCEL-006: notification به اعضای متاثر.

```gherkin
Feature: Host cancels a plan
  Scenario: Host cancels a paid plan
    Given a plan has confirmed paid participants
    When the host cancels it with a valid reason
    Then new joins should be blocked
    And participants should be notified
    And eligible refunds should be created according to policy
    And audit history should be preserved

  Scenario: Host reschedules
    Given a plan has confirmed participants
    When the host changes date or time
    Then the change should be marked material
    And participants should receive the new schedule
    And available options should be clear
```

## EPIC 13 — Notifications

Triggerها: invitation، request، approval/rejection، payment، ticket، schedule change، announcement، reminder، cancellation، check-in، feedback، social request و report status.

Stories:
- NOTIF-001: دریافت دعوت.
- NOTIF-002: دریافت تغییر زمان/مکان.
- NOTIF-003: انتخاب کانال مجاز.
- NOTIF-004: تفکیک پیام تراکنشی از تبلیغاتی.
- NOTIF-005: جلوگیری از duplicate notification.
- NOTIF-006: بازگشت به context صحیح از اعلان.

```gherkin
Feature: Plan notifications
  Scenario: Material schedule update
    Given I have a confirmed membership
    When the host changes the start time
    Then I should receive a transactional notification
    And it should identify the old and new time
    And link to the updated plan

  Scenario: Duplicate delivery
    Given a notification has already been delivered
    When the provider retries the same event
    Then no duplicate in-app notification should be created
```

## EPIC 14 — Social Affinity و ارتباط

هدف بلندمدت: شکل‌گیری جمع و ارتباط بر پایه علایق مشترک؛ نه دوست‌یابی اجباری.

قواعد: opt-in، انتخاب علاقه‌های قابل نمایش، aggregate/limited explanation، عدم افشای حضور در Private Plan، mutual consent، block/report، عدم live location، عدم استنباط حساس.

Stories:
- SOC-001: کشف افراد/گروه‌های دارای علاقه مشترک.
- SOC-002: کنترل علایق قابل نمایش.
- SOC-003: درخواست ارتباط با پذیرش دوطرفه.
- SOC-004: رد/نادیده‌گرفتن.
- SOC-005: block/report.
- SOC-006: خروج از social discovery.
- SOC-007: مخفی‌ماندن حضور Private.
- SOC-008: کشف گروه‌های علاقه‌محور؛ شکل دقیق Open Decision.

```gherkin
Feature: Consent-based social connections
  Scenario: Send connection request
    Given both users enabled eligible social discovery
    And visible interests overlap
    When I send a connection request
    Then the other user should receive it
    And no active connection should exist before acceptance

  Scenario: Accept connection
    Given I received a connection request
    When I accept it
    Then a mutual connection should become active
    And both users should be able to disconnect or block

  Scenario: Private attendance stays private
    Given I attended a private plan
    And I have not enabled attendance sharing
    When another user views my public profile
    Then that attendance must not be shown
```

## EPIC 15 — Profile و My Plans

Sections: Upcoming، Created by Me، Past، Tickets/Payments، Saved، Invitations، Requests، Feedback/Memory، Interests، Social Connections، Privacy/Security.

Stories:
- PROFILE-001: دیدن پلن‌های پیش‌رو.
- PROFILE-002: مدیریت پلن‌های ساخته‌شده.
- PROFILE-003: مشاهده بلیت/پرداخت.
- PROFILE-004: مشاهده Saved.
- PROFILE-005: تاریخچه.
- PROFILE-006: مدیریت داده و privacy.
- PROFILE-007: پنهان‌کردن نمایش یک Plan از پروفایل بدون دستکاری سوابق مالی/قانونی الزامی.

## EPIC 16 — Feedback، Memory و Personalization

Workflow: Plan ends → attendance check → feedback prompt → rating/tags/private note → visibility choice → consent-based taste update.

Stories:
- MEM-001: ارزیابی تجربه.
- MEM-002: ثبت liked/disliked.
- MEM-003: یادداشت شخصی.
- MEM-004: خصوصی نگه‌داشتن feedback.
- MEM-005: کنترل اثر feedback بر پیشنهادها.
- MEM-006: حذف/اصلاح taste.
- MEM-007: public review فقط با attendance معتبر و policy.

```gherkin
Feature: Post-plan feedback
  Scenario: Attendee submits private feedback
    Given I have verified attendance
    And the plan is completed
    When I submit a rating and private note
    Then feedback should remain private
    And it may be used for personalization only under my consent

  Scenario: Non-attendee claims verified review
    Given I have no verified attendance
    When I submit a verified attendee review
    Then the verified-review claim should be rejected
```

## EPIC 17 — Organizer و Organization

Stories:
- ORG-001: ساخت صفحه برگزارکننده.
- ORG-002: ساخت Organization و دعوت اعضا.
- ORG-003: مشاهده سطح verification.
- ORG-004: محدودکردن staff permissions.
- ORG-005: مدیریت Plan سازمانی.
- ORG-006: مدیریت payout در صورت فعال‌شدن مدل مالی.

Workflow: type selection → profile → contact verification → optional business verification → organizer page → team roles → Plan → operations → reporting/payout.

## EPIC 18 — Trust, Safety و Moderation

Report categories: fake/misleading، unsafe، harassment، discrimination، spam/scam، payment/ticket fraud، privacy exposure، copyright، impersonation، prohibited activity، other.

Workflow: `Report → Acknowledge → Triage → Evidence Review → Action → Notify → Appeal/Close`.

Stories:
- SAFE-001: گزارش Plan مشکوک.
- SAFE-002: گزارش Host/Participant.
- SAFE-003: دریافت acknowledgment.
- SAFE-004: Moderator تصمیم مبتنی بر شواهد بگیرد.
- SAFE-005: ثبت audit.
- SAFE-006: appeal.
- SAFE-007: پردازش محدود اطلاعات ایمنی/اضطراری.

```gherkin
Feature: Report an unsafe plan
  Scenario: User reports a plan
    Given I can access a plan
    When I submit a safety report
    Then the report should be recorded
    And I should receive acknowledgement
    And the report should enter review
    But my identity should not be exposed to the host by default

  Scenario: Moderator suspends a plan
    Given I have required moderator permission
    And evidence meets the suspension threshold
    When I suspend the plan with a reason
    Then new joins should be blocked
    And affected users should be notified according to policy
    And the action should be audited
```

## EPIC 19 — Magazine و Content-to-Plan

نقش مجله: inspiration، کشف دنیاهای سرگرمی، راهنمای اجرایی، تبدیل محتوا به Plan، معرفی Organizer و هنرمند/کسب‌وکار مستقل. مجله لایه جذب و الهام است؛ هسته محصول Plan و Recommendation باقی می‌ماند.

Stories:
- MAG-001: ساخت Plan از مقاله.
- MAG-002: اتصال مقاله به پلن واقعی.
- MAG-003: نمایش منبع و تاریخ بررسی.
- MAG-004: اتصال مقاله به World/Category/Plan.
- MAG-005: label شفاف Sponsored.
- MAG-006: ثبت منبع و مجوز تصویر.

Workflow: Idea → Research → Fact Check → Media Rights → Draft → Editorial Review → Publish → Related Plans → Create Plan → Performance Review.

## EPIC 20 — Support / حمایت

حمایت از طبیعت، هنرمندان و کسب‌وکار مستقل با شواهد و rubric؛ نه badge تزئینی.

Stories:
- SUP-001: کشف تجربه/کسب‌وکار مستقل.
- SUP-002: فهمیدن دقیقاً چه چیزی بررسی شده.
- SUP-003: گزارش ادعای نادرست.
- SUP-004: ثبت rubric و evidence توسط Curator.
- SUP-005: جداسازی sponsorship از ranking ارگانیک.

## EPIC 21 — Online Plans و Live Interactive (Future)

### انواع
Scheduled Live، Interactive Session، Watch Party، Online Workshop/Class، Recorded/Replay (فقط با rights/retention).

### نقش‌ها
Broadcaster/Host، Viewer، Participant، Moderator، Co-host، Platform Safety.

### Workflow
Online Plan → schedule/access policy → membership/payment → session scheduled → host preflight → broadcast starts → ingest/transcode/CDN → viewer playback → reactions/chat → moderator actions → end → replay/retention if consented.

Stories:
- LIVE-001: Host در زمان مجاز پخش زنده را شروع کند.
- LIVE-002: preview دوربین/میکروفون و اتصال.
- LIVE-003: تشخیص قطع و reconnect.
- LIVE-004: Viewer با membership معتبر تماشا کند.
- LIVE-005: adaptive quality.
- LIVE-006: reaction.
- LIVE-007: chat در صورت فعال‌بودن.
- LIVE-008: Moderator حذف پیام/mute/timeout/remove.
- LIVE-009: چند Moderator با permission.
- LIVE-010: پایان stream توسط Host/Safety.
- LIVE-011: شفافیت recording و replay.
- LIVE-012: گزارش محتوای زنده.

```gherkin
Feature: Live interactive plan
  Scenario: Authorized host starts a scheduled session
    Given an online plan has a scheduled live session
    And I am its authorized host
    And the session is within its start window
    When I start broadcasting
    Then the session should become live
    And only users with valid access should view it

  Scenario: Viewer without membership requests playback
    Given a private paid plan is live
    And I have no valid membership
    When I request playback
    Then access should be denied
    And no playback credential or manifest should be exposed

  Scenario: Moderator removes abusive participant
    Given I am an authorized moderator
    And a participant violates session rules
    When I remove that participant
    Then their interaction privileges should be revoked
    And the action should be auditable

  Scenario: Host network interruption
    Given a live session is active
    When the host connection is interrupted
    Then viewers should see a reconnecting or paused state
    And the system should not falsely report healthy media

  Scenario: Recording is disabled
    Given a session is configured as non-recorded
    When the host starts broadcasting
    Then recording must remain disabled
    And no replay should be published
```

### معماری رسانه
Media plane از application/control plane جدا باشد. WebRTC گزینه بررسی برای تعامل کم‌تأخیر؛ HLS/Low-Latency HLS گزینه بررسی برای توزیع یک‌به‌چند با مقیاس و adaptive bitrate. انتخاب نهایی وابسته به latency، audience size، cost، network profile، moderation و provider است. Playback token کوتاه‌عمر، stream URL غیرعمومی، chat/reaction مستقل، reconnect، stream health، emergency stop، consent/rights/retention و load test لازم‌اند. هیچ وعده latency بدون اندازه‌گیری داده نشود.

---

# 8. State Machines

## Plan
`Draft → Published → Full → InProgress → Completed → Archived`
جایگزین: `Published → Cancelled → Archived`؛ Full با افزایش ظرفیت ممکن است به Published برگردد. Completed/Cancelled Join جدید نمی‌پذیرند.

## Membership
`Requested → Approved → Confirmed → CheckedIn → Attended`
جایگزین: Requested→Rejected؛ Requested/Approved/Confirmed→Cancelled؛ Confirmed→Refunded؛ Confirmed→NoShow پس از رویداد. Membership state و Attendance state جدا باشند.

## Join Request
`Pending → Approved / Rejected / Withdrawn / Expired`

## Invitation
`Active → Expired / Revoked / Exhausted`

## Order
`Created → Held → AwaitingPayment → Paid → Fulfilled`
یا `Failed / Expired / Cancelled`; recovery به ReconciliationRequired.

## Payment
`Pending → Verified → PartiallyRefunded → Refunded`; یا Failed/Expired/Cancelled/Disputed.

## Ticket
`Issued → CheckedIn`; یا Cancelled/Refunded/Revoked.

## Online Session
`Scheduled → Starting → Live → Paused → Reconnecting → Ended`; یا Cancelled/SafetyStopped.

---

# 9. Information Architecture و Screens

Primary navigation پیشنهادی:
- Home
- Discover
- Create Plan (primary action)
- My Plans
- Profile

Magazine/Worlds ورودی‌های مهم discovery باشند اما Create/Join loop را پنهان نکنند.

Screens:
1. Home/personalized entry.
2. Discover/Search.
3. Category/World.
4. Plan Detail.
5. Create Plan wizard.
6. Preview.
7. Join/Request.
8. Checkout.
9. Payment result.
10. Ticket.
11. Private invitation landing.
12. QR resolve.
13. Host dashboard.
14. Check-in scanner.
15. My Plans.
16. Profile/Taste.
17. Social connections.
18. Report flow.
19. Organizer onboarding.
20. Magazine article.
21. Admin/curation/moderation.
22. Online live room (future).

برای هر screen loading، empty، no results، offline، permission denied، expired invitation، full/cancelled/completed، payment pending/failed، access denied، stale data، host unavailable و success state تعریف شود.

---

# 10. Design، UX و Motion

سند مادر قبلی مرجع visual identity است: فارسی RTL، Day/Night، Vazirmatn، رنگ‌های نقش‌محور، photography واقعی و دارای مجوز، Chiyo محدود و خط مسیر کهربایی.

الزامات این محصول:
- Discover سریع و لذت‌بخش.
- Create flow مرحله‌ای، قابل ذخیره و resume.
- Join کوتاه و شفاف.
- مبلغ و policy پیش از پرداخت.
- private access بدون leakage.
- Host tools در فضای جدا.
- mobile-first، guest-friendly، weak-network.
- semantic controls، keyboard، focus، screen reader، contrast، reduced motion.
- مسیر Discover→Detail→Join/Checkout continuity.
- Create wizard progress روشن.
- Ticket confirmation feedback کوتاه.
- Check-in بدون animation کند.
- no scroll-jacking و autoplay پس‌زمینه.

---

# 11. AI و Agent Architecture

AI یک قابلیت هدفمند است، نه جایگزین محصول.

## 11.1 قابلیت‌ها
1. **Intent Interpreter:** تبدیل فارسی طبیعی به context ساختاریافته؛ slot extraction، time/location ambiguity، budget، hard/soft constraints، confidence.
2. **Recommendation Explanation:** تولید توضیح فقط از reason codes و evidence.
3. **Plan Creation Copilot:** ساخت draft از زبان طبیعی؛ Host باید همه facts را تأیید کند.
4. **Taste Assistant:** استخراج preference با consent، confidence و امکان اصلاح.
5. **Organizer Copilot:** کمک به توضیح، قوانین، checklist و پیام؛ facts فقط از ورودی/منبع معتبر.
6. **Moderation Assist:** triage و classification؛ تصمیم شدید با human review.
7. **Editorial Assist:** tagging، خلاصه و استخراج؛ انتشار نهایی انسانی.

## 11.2 ممنوعیت‌ها
- AI مستقیماً payment، membership، capacity، permission یا moderation state را تغییر ندهد.
- ساخت ساعت/قیمت/مکان/ظرفیت/Review جعلی ممنوع.
- tool calls محدود و allowlisted.
- structured schema و validation.
- prompt injection در user-generated content کنترل شود.
- PII حداقلی.
- inferred sensitive traits ممنوع.
- fallback deterministic.
- model/prompt versioning، evidence references، evaluation، cost/latency budget و human escalation.

```gherkin
Feature: Natural language plan discovery
  Scenario: Parse explicit constraints
    Given I ask for "a free onsite plan near me this Friday"
    When the intent interpreter processes my request
    Then it should identify free as a hard price constraint
    And onsite as the requested mode
    And Friday as the requested date
    And location as permission-dependent or manually selectable
    And unresolved ambiguity should be explicit

  Scenario: AI cannot invent event data
    Given no verified start time exists for a candidate
    When AI explains the recommendation
    Then it must not invent a start time
    And it must say that the time is unavailable or unverified

  Scenario: AI provider is unavailable
    Given the AI provider is unavailable
    When I request discovery
    Then deterministic discovery should remain usable
    And AI failure must not block core product
```

---

# 12. Data Quality، Supply Operations و Content Rights

هر داده حساس: منبع، منبع‌دهنده، checked_at، recheck_due، verification method، confidence/status، editor و history.

اطلاعات Host تا زمان بررسی «ثبت‌شده توسط برگزارکننده» است، نه «تأییدشده توسط پلتفرم».

Operations:
`Candidate → Data Collection → Contact → Visit/Verification → Quality/Safety Review → Media Permission → Provenance → Publish → Recheck → Update/Suspend`

Media rights: uploader/source، photographer، license، allowed use، attribution، expiry/revocation و AI-generated label.

نقش‌ها: Experience Curator، Organizer Support، Trust & Safety Moderator، Payment/Reconciliation Operator، Content Editor و Technical Support.

---

# 13. Technical Architecture Requirements

- Modular monolith؛ تفکیک سرویس فقط با نیاز اثبات‌شده.
- interfaces/adapters برای Recommendation، Payments، Notifications، Maps، Media و Live.
- UI/domain/application/data separation.
- server-side authorization و object-level access.
- idempotent join/payment/check-in commands.
- signed webhooks، replay protection، retries، reconciliation و audit.
- stable event schemas، correlation IDs.
- provider selection پس از بررسی availability بازار هدف، هزینه، reliability، legal constraints، data residency، API/webhook، fallback و portability.
- Persian RTL، mobile-first، timezone، calendar و currency policy روشن.
- responsive media، cache با freshness، graceful degradation.
- search/join در نبود AI همچنان کار کند.
- backup/restore، monitoring، alerting، secrets management و rollback.

Security baseline با OWASP API Security Top 10 هم‌راستا باشد: object-level authorization، authentication، property/function authorization، resource consumption، sensitive business flows، SSRF، misconfiguration، inventory و unsafe API consumption.

---

# 14. Analytics Event Taxonomy

حداقل eventها:
`plan_list_viewed`, `recommendation_requested`, `recommendation_impression`, `recommendation_opened`, `recommendation_hidden`, `search_submitted`, `filter_applied`, `plan_detail_viewed`, `plan_saved`, `plan_creation_started`, `plan_draft_saved`, `plan_published`, `invitation_created`, `invitation_opened`, `invitation_revoked`, `join_started`, `join_requested`, `join_approved`, `membership_confirmed`, `checkout_started`, `payment_verified`, `payment_failed`, `refund_requested`, `refund_completed`, `ticket_issued`, `ticket_checked_in`, `attendance_verified`, `plan_cancelled`, `plan_completed`, `feedback_submitted`, `taste_consent_changed`, `social_request_sent`, `social_connection_accepted`, `plan_reported`, `moderation_action_taken`.

هر event: schema_version، actor role، plan mode/visibility/price model، category، source surface، ranker version، timestamp، consent context. raw invitation token، ticket secret، payment secret و private location در analytics ممنوع.

---

# 15. Non-functional Requirements

**Security:** private access، payment state، capacity، duplicate membership/ticket/attendance، audit و secret hygiene.

**Privacy:** data minimization، consent granularity، private attendance، private Memory، deletion/retention، privacy-preserving analytics.

**Reliability:** payment reconciliation، retry-safe webhooks، graceful AI/provider failure، backups.

**Performance:** mobile-first، lazy heavy media، paginated search، no live player assets on normal pages؛ SLO پس از baseline measurement تعیین شود.

**Accessibility:** keyboard، screen reader، contrast، RTL focus، reduced motion.

**Localization:** Persian normalization، Jalali/Gregorian policy، timezone، currency/unit ambiguity.

---

# 16. Test Strategy

Layers:
- Domain unit tests.
- API/application integration.
- DB transaction/concurrency.
- provider contract tests.
- Gherkin acceptance.
- E2E.
- visual regression.
- accessibility.
- security.
- load tests.
- payment chaos/reconciliation.
- live media tests in future.

Critical concurrency:
- آخرین ظرفیت، simultaneous join.
- آخرین بلیت، concurrent checkout.
- duplicate webhook.
- payment success after hold expiry.
- host cancellation during checkout.
- repeated check-in.
- invitation max-use race.
- revoke concurrent with join.
- multiple staff scan same ticket.
- double submit create/publish.

Fixtures: Public/Private، Free/Paid، Onsite/Online، Open/Approval/Invite-only، Full/Cancelled/Completed، stale/verified، timezone، Persian variants، low bandwidth، provider unavailable، blocked/suspended.

---

# 17. Release Plan و Delivery Gates

## R0 — Discovery & Blueprint
Repository audit، product map، journeys، service blueprint، domain/ERD، permissions، state machines، architecture، risks، story map و estimates.  
**Gate:** تأیید blueprint.

## R1 — Foundation
Identity/Guest، profile basics، RTL design system، navigation، Plan domain، admin/audit، CI/test/security.  
**Gate:** پایه قابل تست.

## R2 — Create & Publish Onsite
Create wizard، schedule/location/capacity، public/private، free/paid metadata، preview/publish/draft، Host dashboard پایه.  
**Gate:** Host Plan معتبر منتشر کند.

## R3 — Discover & Recommendation Baseline
Search، browse، location/manual area، filters، rule-based retrieval/ranking، explanations، analytics/golden set.  
**Gate:** کاربر Plan مرتبط پیدا کند.

## R4 — Join & Private Invitation
Free join، approval، invite link/QR، private access، capacity concurrency، membership.  
**Gate:** Public/Private Free end-to-end.

## R5 — Paid Join & Ticketing
Order/hold، payment adapter، webhook verification، ticket، refund/cancel، reconciliation.  
**Gate:** تست پول واقعی کنترل‌شده، duplicate webhook، race و refund.

## R6 — Event Operations
Notifications، host communications، check-in، attendance، report، completion/feedback.  
**Gate:** یک رویداد واقعی از ایجاد تا check-in و تکمیل مدیریت شود.

## R7 — Taste & Social
Feedback، taste controls، consent، social discovery، mutual connection، block/report.  
**Gate:** privacy-safe personalization/social.

## R8 — Organizer & Supply Scale
Organization، staff roles، verification، curator، trust operations، reporting.  
**Gate:** عملیات چند برگزارکننده.

## R9 — Online Plans baseline
Online Plan، secure access، scheduled sessions، attendance semantics، moderation/report.  
**Gate:** تجربه آنلاین زمان‌دار امن.

## R10 — Live Interactive Beta
Broadcaster، viewer، moderator، media provider، playback token، reaction/chat، reconnect، safety، recording policy، load/abuse tests.  
**Gate:** beta محدود با runbook.

---

# 18. Gini Agent Assignments

**Product Architect/PM:** decision log، story map، prioritization، traceability و gates.

**UX Research/Service Designer:** personas/JTBD، participant/host/guest/organizer journeys، service blueprint، usability plan، RTL/accessibility.

**UX/UI/Motion:** IA، screen inventory، prototype، design system، responsive states، motion.

**Domain Architect:** bounded contexts، ERD، invariants، state machines، permission matrix، event contracts.

**Recommendation/ML Engineer:** context schema، retrieval، hard filters، ranking baseline، diversity، evaluation، experiments، privacy.

**AI Engineer:** Persian intent parsing، structured output، tools، prompt/versioning، eval، fallback، safety.

**Backend:** domain services، authz، Plan lifecycle، membership، invitations، payment، notification، audit.

**Frontend:** guest/member/host، RTL، create/join/checkout، dashboard، states، accessibility.

**Payments/Security:** gateway adapter، webhook، idempotency، holds، refund/reconciliation، threat model.

**QA:** Gherkin، unit/integration/E2E، concurrency، payment sandbox، accessibility، visual regression.

**DevOps/SRE:** environments، CI/CD، observability، backups، alerts، secrets، rollback، load.

**Trust & Safety/Ops:** report taxonomy، moderation، organizer verification، safety، escalation/appeal.

**Live Media Architect (future):** WebRTC/HLS tradeoff، ingest/transcode/CDN، auth، cost/latency، moderation، rights، load.

Parallelization: contracts مشترک اول تثبیت؛ ownership و branch/workspace مشخص؛ merge پس از test/review؛ تصمیم محصول خودسرانه تغییر نکند؛ evidence تحویل شود؛ secret واقعی در prompt/artifact قرار نگیرد.

---

# 19. Open Decisions Register

Gini باید برای هر مورد گزینه‌ها، trade-off، هزینه، ریسک و توصیه ارائه کند:
1. اصطلاحات Plan/Event/Experience در UI/domain.
2. Hybrid در چه نسخه‌ای؟
3. Online در MVP فقط scheduled link یا interactive room؟
4. روش authentication/verification.
5. Jalali/Gregorian و timezone.
6. currency و واحد محاسبه/نمایش/تسویه.
7. payment gateway و محدودیت قانونی/عملیاتی.
8. commission/payout و مدل مالی Organizer.
9. refund/cancellation policy.
10. waitlist و hold duration.
11. capacity unlimited یا سقف.
12. age/identity checks برای فعالیت‌های خاص.
13. نمایش تعداد/هویت شرکت‌کنندگان.
14. social discovery چه داده‌ای را نمایش می‌دهد؟
15. ارتباط فردی یا group membership؟
16. chat درون Plan یا announcement کافی؟
17. چه اطلاعاتی از Private پیش از Join دیده شود؟
18. زمان reveal مکان.
19. online/offline check-in.
20. verified attendance methodology.
21. public reviews یا private feedback؟
22. Organizer verification tiers.
23. media rights.
24. data retention/deletion.
25. personalization consent granularity.
26. AI provider/cost/latency.
27. ranking weights و sponsored placement.
28. map provider و route accuracy.
29. live media provider/architecture.
30. live chat policy/moderator ratio.
31. recording/replay default.
32. captions/transcription.
33. live participant capacity.
34. data residency/privacy/legal.
35. SLA/support hours.

---

# 20. Risk Register

| Risk | اثر | کنترل |
|---|---|---|
| Overselling | مالی/اعتماد | atomic capacity hold و concurrency test |
| پرداخت موفق، عضویت ناموفق | مالی | reconciliation queue |
| جعل پرداخت با redirect | مالی | server-side verification |
| افشای Private | privacy/safety | scoped token و object auth |
| اشتباه QR دعوت و بلیت | fraud | purpose-specific credential |
| اطلاعات غلط Host | trust/safety | provenance، report، verification |
| پیشنهاد نامرتبط | retention | hard filters و evaluation |
| cold start | کیفیت کشف | context و supply curated |
| popularity bias | fairness | re-ranking و exposure audit |
| social unwanted | privacy/abuse | opt-in و mutual consent |
| رویداد ناایمن | physical safety | disclosure/report/host policy |
| لغو و refund | مالی | state machine |
| اینترنت ضعیف | operations | optimized check-in/offline design |
| abuse در Live | safety | moderation و emergency controls |
| هزینه streaming | unit economics | capacity tiers و provider review |
| AI hallucination | trust | evidence validation و fallback |
| provider dependency | continuity | adapters و portability |
| scope creep | schedule | release gates و non-goals |

---

# 21. Traceability Matrix

Gini باید تمام Requirementها را به Story، Gherkin، UI، API، Entity، Analytics و Test وصل کند.

| Requirement | Story IDs | Feature file | Screen/Flow | Domain/API | Test |
|---|---|---|---|---|---|
| Discovery | DISC-* | discover.feature | Discover | Search/Plan | E2E |
| Recommendation | REC-* | recommendation.feature | Home/Discover | Recommendation | offline + E2E |
| Create Plan | CREATE-* | create_plan.feature | Create wizard | Plan | integration/E2E |
| Private invite | INV-* | invitation.feature | Invite landing | Invitation | security/E2E |
| Free join | JOIN-* | join.feature | Join | Membership | concurrency |
| Payment | PAY-* | payment.feature | Checkout | Order/Payment/Ticket | contract/chaos |
| Check-in | CHECK-* | checkin.feature | Scanner | CheckIn | E2E |
| Social | SOC-* | social.feature | Profile/Social | Connection | privacy |
| Live future | LIVE-* | live.feature | Live room | OnlineSession | load/safety |

این ماتریس نقطه شروع است، نه فهرست کامل. قبل از development باید برای تمام requirements تکمیل شود.

---

# 22. Initial Prompt برای Gini

```text
You are Gini's principal product delivery system for PlanChie?.

PRODUCT TRUTH:
PlanChie? is an entertainment platform where people discover the most relevant
and nearby plans, create their own plans, or join other people's plans.
Plans can be onsite or online, public or private, free or paid.
The first delivery priority is real-world onsite plans: creation, discovery,
private invitations/QR, joining, payment, ticketing, host operations, check-in
and post-event feedback.
Interactive live experiences with a camera broadcaster, viewers, reactions and
moderators are a future track. Design for evolution, but do not delay onsite MVP.

NON-NEGOTIABLE:
- Recommendation is central.
- A user can be both host and participant.
- Mode, visibility, price and join policy are independent axes.
- Private plans must never leak to public search or unauthorized APIs.
- Paid membership is confirmed only after verified server-side payment.
- Capacity must never oversell under concurrency.
- AI cannot invent facts or change payment/access state.
- Social connection is opt-in and mutual.
- Guest discovery remains possible.
- Persian RTL, mobile-first and weak-network resilience are first-class.
- Preserve all existing repository changes.

STAGE 0 — AUDIT ONLY:
Read this blueprint and the prior PlanChiye PRD/RFP.
Inspect the entire repository, Git status, branches, migrations, tests and deployment.
Do not edit code, reset, delete, rebase, commit, deploy or spend money.
Produce source-of-truth map, conflicts and open decisions.

STAGE 1 — BLUEPRINT:
Deliver product narrative, actors/JTBD, service blueprint, sitemap, end-to-end
workflows, domain model/ERD, permission matrix, state machines, recommendation
architecture/evaluation, AI boundaries, payment/invitation threat model,
online/live architecture options, prioritized story map, INVEST stories,
Gherkin feature files, traceability matrix, assumptions, risks, estimates and gates.

STAGE 2 — VALIDATION:
Prototype participant and host flows. Test discover→detail→join, create→publish→invite,
paid checkout states, private access and permissions. Obtain product-owner approval.
Do not silently resolve policy decisions.

STAGE 3 — IMPLEMENTATION:
Only after explicit approval, deliver vertical slices in release order.
Implement invariants before UI shortcuts. Add tests, analytics and observability.
Preserve auditability/idempotency. Demo and report each release.

STAGE 4 — ONLINE/LIVE:
Do not build production live streaming before onsite core acceptance.
Validate Online baseline, media architecture, cost, latency, moderation, access,
rights and operations. Run a limited beta before general availability.

Every delivery must include:
scope/requirement IDs; journey/workflow; stories/Gherkin; domain/API/data changes;
UI/accessibility; security/privacy; tests/evidence; analytics/observability;
risks/open decisions; demo and acceptance checklist.

Never call a feature complete merely because code exists. Completion requires
acceptance criteria, tests, permissions, failure states, observability and
product-owner review.
```

---

# 23. Acceptance Gates

## Gate A — Product Clarity
- تعریف محصول روشن و قابل توضیح.
- تفاوت Plan با listing/ticketing مشخص.
- Recommendation central.
- Onsite MVP و Online future تفکیک.

## Gate B — Onsite Core
- Guest Public Plan را کشف کند.
- کاربر Plan مرتبط پیدا کند.
- Host Plan حضوری بسازد.
- Public/Private و Free/Paid.
- private link/QR کنترل‌شده.
- free join.
- paid checkout و ticket.
- no overselling.
- host member management.
- check-in معتبر.
- completion و feedback.

## Gate C — Trust & Recommendation
- explanation واقعی.
- hard constraints بدون نقض.
- no private leakage.
- payment/membership audit.
- consent/privacy.
- stale data handling.

## Gate D — Social
- taste قابل کنترل.
- mutual connection.
- block/report.
- private attendance پنهان.

## Gate E — Online/Live
- Online Plan امن.
- stream access فقط برای عضو.
- broadcaster/viewer/moderator roles.
- moderation واقعی و audit.
- reconnect/failure handling.
- recording consent/rights.
- load/cost/safety beta.

---

# 24. منابع روش‌شناختی و فنی

نیازمندی‌های اختصاصی PlanChie? از خواسته مالک محصول و PRD قبلی آمده‌اند. منابع زیر برای روش story writing، Gherkin، Recommendation، API security و بررسی مسیر Live استفاده شده‌اند؛ این‌ها انتخاب قطعی vendor یا architecture نیستند.

1. Cucumber — Gherkin Reference: https://cucumber.io/docs/gherkin/reference/  
   Feature/Rule/Scenario، Given/When/Then، Scenario Outline و observable outcomes.

2. European Commission — PM² Tools & Techniques / INVEST: https://ec.europa.eu/assets/pm2/pm2-tools_and_techniques.html  
   Independent, Negotiable, Valuable, Estimable, Small, Testable.

3. Google — Recommendation Systems Overview: https://developers.google.com/machine-learning/recommendation/overview/types  
   Candidate generation، scoring و re-ranking.

4. Google — Recommendation Scoring: https://developers.google.com/machine-learning/recommendation/dnn/scoring  
   جداسازی candidate generation و scoring و توجه به ranking bias.

5. OWASP API Security Project: https://owasp.org/projects/api-security-project  
   Object-level authorization، authentication، resource consumption و sensitive business flows.

6. Apple — HTTP Live Streaming: https://developer.apple.com/documentation/HTTP-Live-Streaming  
   delivery، adaptive bitrate و streaming.

7. Apple — Low-Latency HLS: https://developer.apple.com/documentation/http-live-streaming/enabling-low-latency-http-live-streaming-hls  
   ملاحظات low-latency one-to-many delivery.

## روش انتخاب‌شده
Story Mapping برای پوشش end-to-end و release slicing؛ INVEST برای کیفیت story؛ Gherkin/BDD برای رفتار قابل آزمون؛ State Machines برای چرخه‌های حساس؛ Traceability برای اتصال requirement تا test؛ Recommendation چندمرحله‌ای با hard filter پیش از ranking؛ AI evaluation و fallback؛ Threat Modeling و object-level authorization؛ Vertical Slice Delivery.

---

# 25. واژه‌نامه

| واژه | تعریف |
|---|---|
| Plan | تجربه/برنامه جمعی اصلی |
| Onsite | حضور در مکان فیزیکی |
| Online | تجربه در بستر دیجیتال |
| Hybrid | تجربه ترکیبی |
| Host | سازنده/مسئول Plan |
| Participant | عضو/شرکت‌کننده |
| Organizer | برگزارکننده فردی/سازمانی |
| Co-host | هم‌میزبان با دسترسی محدود |
| Moderator | مدیر تعاملات/ایمنی |
| Public | قابل کشف عمومی |
| Private | فقط با مجوز/دعوت |
| Invitation | مجوز scoped برای مشاهده/Join |
| Ticket QR | credential مستقل check-in |
| Membership | رابطه کاربر با Plan |
| Join Request | درخواست عضویت منتظر تأیید |
| Order | سفارش خرید |
| Payment | وضعیت مالی |
| Ticket | مجوز ورود |
| Check-in | ثبت ورود واقعی |
| Attendance | حضور ثبت‌شده |
| Recommendation | پیشنهاد متناسب با context |
| Taste Profile | ترجیحات صریح/مجاز |
| Social Connection | ارتباط دوطرفه با رضایت |
| Live Session | نشست پخش زنده |
| Broadcaster | Host پخش‌کننده |
| Viewer | تماشاگر |
| Gherkin | زبان ساختاریافته Given/When/Then |
| INVEST | معیار کیفیت Story |
| DoR | Definition of Ready |
| DoD | Definition of Done |

---

# اصل نهایی

PlanChie? قرار نیست فقط بگوید چه رویدادهایی وجود دارند. باید کمک کند آدم‌ها سرگرمی متناسب با خودشان را پیدا کنند، خودشان تجربه بسازند، به جمع مناسب بپیوندند، حضور واقعی داشته باشند و از دل علاقه‌های مشترک، ارتباط و اجتماع شکل بگیرد.

**محصول از پلن حضوری و اجرای واقعی شروع می‌شود؛ Recommendation موتور کشف و اتصال است؛ تجربه آنلاین و پخش زنده مسیر تکامل پلتفرم است.**

`Discover → Create or Join → Participate → Connect → Remember → Discover Better`
