# Changelog

All notable changes to PlanChie are documented here. Versions follow the owner's
release scheme (`PCH-V<major>.<minor>`); the first release is **PCH-V1.0**.

## PCH-V1.0 — 2026-12-14

First versioned release. The platform is a Persian, RTL-first experience
discovery and collective planning web app + installable PWA (Tehran pilot).

### Profile & Passport (this release's focus)

- **Profile dashboard rebuilt mobile-first**: identity summary card with a single
  minimal «ویرایش» action, four stat cards (تجربهٔ تکمیل‌شده / پلن ساختم /
  دعوت‌نامهٔ فعال / پیام‌ها و اعلان‌ها) in a 2×2 mobile / 4-up desktop grid with
  drill-down, and a completion bar that becomes a badge at 100%.
- **Username contract**: a real public `handle` (canonicalized, unique) replaces
  the display-name-as-identifier; completion is measured against the six
  approved criteria (username, first name, last name, province+city, bio,
  deliberate image).
- **Photo upload + avatar/photo independence**: the active image pointer
  (`avatarUrl`) can be a default avatar, an `initials:<hex>` token, or the
  uploaded photo route; choosing one never deletes the other.
- **«آماده به کار» stamp**: awarded at 100% profile completion (even with zero
  experiences), idempotent, never revoked; rendered as a blue-ink stamp
  overlapping the passport cover and paper.
- **Passport live data**: the passport reads the real username, counts, and the
  active avatar — so changing the profile image changes the passport image.
- **Fixed: avatar/photo save was silently dropped.** `updateIdentityAction` now
  forwards the picker's hidden `avatarUrl`, so the chosen avatar/photo/color
  persists and the completion «تصویر پروفایل» criterion flips to satisfied.
- **Instagram Story share**: new owner-only `/passport/story` renders a real
  1080×1920 (9:16) card on `<canvas>` with the user's real avatar, name, city,
  counts, and the ready stamp; share via Web Share API (PNG file) with a
  download fallback; light/dark themes. No sensitive data (no national id,
  phone, email, exact address, QR, or invite token).

### Notifications & Admin

- **Unified inbox** with «پیام‌ها» / «اعلان‌ها» tabs, per-tab unread badges, and
  optimistic mark-read; real notification-channel toggles (push/email/SMS) via
  `/api/notifications/preferences`.
- **Admin username rename** with mandatory reason, MFA step-up (single-use TOTP
  replay protection), before/after audit, and a service-token bridge to the
  platform.

### Platform (accumulated)

- Plan-centric domain (Plan / Occurrence / Ticket), CIMO channels, magazine,
  league, memory studio, report builder, admin IAM + BI dashboard, admission
  ticket + HMAC QR + host-scoped scanner, Neshan map integration, calendar,
  weather rail, and the mobile-first shell (glass nav pill + desktop sidebar).

### Engineering

- Permanent engineering constitution (`docs/engineering/CONSTITUTION.md`),
  `ARCHITECTURE.md`, `DEVELOPMENT_LOG.md`, and automated gates
  (`audit:security`, `audit:ui-text`) wired into `pnpm verify`.
- Test suite: 819 passing (17 skipped); production build: 67 routes.

### Known limitations

- Interactive browser confirmation of the avatar save and the story share
  requires an OTP login and was verified at the data layer + server render
  rather than by a scripted click.
- Web Share API is not available on all desktop browsers; the download fallback
  covers that case.
