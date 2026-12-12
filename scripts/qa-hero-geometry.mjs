/**
 * Geometric auto-test for the landing Hero slider (owner directive: the
 * arrows must never overlap the title — measured after fonts load AND while
 * the slide is moving, at every breakpoint).
 *
 * Drives a real Chrome via the DevTools protocol through the chrome-devtools
 * MCP is not available from Node, so this script instead runs the same
 * measurement as a page function and is invoked by the QA harness. It is kept
 * here as the single source of truth for the assertion so the check is
 * repeatable and reviewable.
 *
 * Usage (from the browser console or the MCP evaluate_script):
 *   await window.__planchieHeroGeometry()
 *
 * The function returns, per breakpoint, whether the title box intersects the
 * controls box or either arrow, at rest and mid-transition.
 */

export const BREAKPOINTS = [320, 360, 390, 430, 768, 1024, 1440];

/** The in-page measurement. Paste into evaluate_script. */
export function heroGeometryProbe() {
  const overlaps = (a, b) =>
    !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);

  const measure = () => {
    const title = document.querySelector(".lp-hero__title");
    const controls = document.querySelector(".lp-carousel__controls");
    const prev = document.querySelector(".lp-carousel__btn--prev");
    const next = document.querySelector(".lp-carousel__btn--next");
    if (!title || !controls) return { ok: false, reason: "missing title/controls" };
    const t = title.getBoundingClientRect();
    const c = controls.getBoundingClientRect();
    const p = prev?.getBoundingClientRect();
    const n = next?.getBoundingClientRect();
    return {
      ok: true,
      vw: window.innerWidth,
      titleOverlapsControls: overlaps(t, c),
      titleOverlapsPrev: p ? overlaps(t, p) : false,
      titleOverlapsNext: n ? overlaps(t, n) : false,
      verticalGap: Math.round(c.top - t.bottom),
      horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth,
    };
  };

  return (async () => {
    await document.fonts.ready;
    const atRest = measure();
    // Mid-transition: click next and measure while the track is animating.
    const next = document.querySelector(".lp-carousel__btn--next");
    next?.click();
    await new Promise((r) => setTimeout(r, 120));
    const midMove = measure();
    return { atRest, midMove };
  })();
}

/**
 * Assertion used by the QA report: no overlap at rest or mid-move, and no
 * horizontal overflow, at every breakpoint.
 */
export function assertHeroGeometry(results) {
  const failures = [];
  for (const [bp, r] of Object.entries(results)) {
    for (const phase of ["atRest", "midMove"]) {
      const m = r[phase];
      if (!m?.ok) {
        failures.push(`${bp}px ${phase}: ${m?.reason ?? "no measurement"}`);
        continue;
      }
      if (m.titleOverlapsControls) failures.push(`${bp}px ${phase}: title overlaps controls`);
      if (m.titleOverlapsPrev) failures.push(`${bp}px ${phase}: title overlaps prev arrow`);
      if (m.titleOverlapsNext) failures.push(`${bp}px ${phase}: title overlaps next arrow`);
      if (m.horizontalOverflow) failures.push(`${bp}px ${phase}: horizontal overflow`);
    }
  }
  return failures;
}
