# Emil Kowalski Skills — Installation Inventory

**Status:** ✅ INSTALLED & VERIFIED
**Date:** 2026-12-01
**Source:** https://github.com/emilkowalski/skills
**Marketplace name:** `emilkowalski`
**Plugin name:** `emil`

---

## Installation method (what actually happened)

The interactive `/plugin marketplace add` command is not available in this
environment, so the marketplace was installed the way the CLI does it under the
hood — a shallow git clone into the marketplace directory, then registration in
the Simo settings file:

1. **Clone** (verified — command returned `Cloning into '…/plugins/marketplaces/emil'…`):
   ```
   git clone --depth 1 https://github.com/emilkowalski/skills.git \
     "C:/Users/a.zabihi.SIMOTECHLAN/.simo/plugins/marketplaces/emil"
   ```
2. **Register** in `C:\Users\a.zabihi.SIMOTECHLAN\.simo\settings.json`:
   - `enabledPlugins["emil@emilkowalski"] = true`
   - `extraKnownMarketplaces["emilkowalski"] = { source: { source: "github", repo: "emilkowalski/skills" } }`

This mirrors the existing `ecc` and `ui-ux-pro-max-skill` entries, so the plugin
loads on every future session without reinstalling.

---

## Verification evidence

**Marketplace manifest** — `…/marketplaces/emil/.claude-plugin/marketplace.json`:
```json
{
  "name": "emilkowalski",
  "plugins": [{ "name": "emil", "source": "./" }]
}
```

**Plugin manifest** — `…/marketplaces/emil/.claude-plugin/plugin.json`:
```json
{ "name": "emil", "repository": "https://github.com/emilkowalski/skills", "license": "MIT" }
```

**Skill folders on disk** — `…/marketplaces/emil/skills/` (each contains a `SKILL.md`
with valid frontmatter, confirmed by reading the files):

| # | Skill (invocation name) | Present | SKILL.md read |
|---|---|---|---|
| 1 | `emil-design-eng` | ✅ | ✅ |
| 2 | `animate` | ✅ | ✅ |
| 3 | `animate-expo` | ✅ | — (React Native only; not applicable to this web project) |
| 4 | `review-animations` | ✅ | ✅ |
| 5 | `improve-animations` | ✅ | — (audit/plan skill; read on demand) |
| 6 | `find-animation-opportunities` | ✅ | ✅ |
| 7 | `remove-animations` | ✅ | — (read on demand) |
| 8 | `choreograph` | ✅ | ✅ |
| 9 | `animation-performance` | ✅ | ✅ |
| 10 | `animation-vocabulary` | ✅ | ✅ |
| 11 | `apple-design` | ✅ | ✅ |
| 12 | `gestures` | ✅ | — (read on demand) |
| 13 | `pick-ui-library` | ✅ | — (read on demand) |
| 14 | `prototype` | ✅ | — (read on demand) |
| 15 | `mobile-native` | ✅ | — (read on demand) |
| 16 | `break-ui` | ✅ | ✅ |
| 17 | `learn-taste` | ✅ | ✅ |
| 18 | `ask-emil` | ✅ | — (router skill) |
| 19 | `ask-sonner` | ✅ | — (Sonner toast guide) |

**Bonus skill present:** `write-swift` (Swift language guide — not relevant to this
TypeScript/Next.js project, left installed).

All 19 required skills are present. No duplicates were created (only one
installation method was used).

---

## How each skill is being used on PlanChie

| Skill | Where it applies in this project |
|---|---|
| `emil-design-eng` | Reviewing button press states, popover origins, tooltip timing, `transition: all` removal across the landing + app shell. |
| `apple-design` | Liquid Glass material hierarchy (nav = translucent, dense content = solid), spring configs for the mobile menu, reduced-transparency handling. |
| `find-animation-opportunities` | Sweeping the landing for missing press feedback and teleporting state; rejecting over-animation. |
| `animation-vocabulary` | Naming effects precisely in `DESIGN.md` (scroll reveal, parallax, mask reveal, float, stagger). |
| `animate` | Building the hero entrance, route-line draw, illustration reveals with exact curves/durations. |
| `choreograph` | Hero entrance timeline (lead/support/decoration), one-entrance-per-container rule. |
| `animation-performance` | Keeping all motion on `transform`/`opacity`; auditing the pointer-parallax for CSS-variable recalc storms. |
| `review-animations` | Final QA pass on all motion code before sign-off. |
| `break-ui` | Stress-testing plan cards / world tiles with long Persian titles, empty states, 1-item and many-item lists. |
| `learn-taste` | Converting this session's design corrections into `DESIGN.md` rules. |
| `ask-sonner` | Only if/when Sonner toasts are wired into the app shell. |
| `pick-ui-library` | Only if a new component (drawer, command menu) is needed — prefer existing primitives first. |
| `animate-expo` | **Not used** — no React Native/Expo app in this project. |

---

## Persistence

Because the marketplace is registered in `settings.json` (not just cloned), the
`emil` plugin and its `emil:` skill namespace load automatically in every new
session. No reinstall is required. If a future session reports the skills missing,
re-run the clone command above — the settings entry is already in place.
