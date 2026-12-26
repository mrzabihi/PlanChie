/**
 * Inline, render-blocking script that applies the saved motion preference
 * before first paint, so there is no flash of an animated state. Mirrors
 * ThemeScript and stays tiny and dependency-free.
 *
 * Default is "system" (follows the OS `prefers-reduced-motion`). The user can
 * force reduce or full; the choice is stored under "planchie-motion".
 */
const script = `(function(){try{var k="planchie-motion";var s=localStorage.getItem(k);var m=(s==="reduce"||s==="full"||s==="system")?s:"system";var r=m==="reduce"?"reduce":m==="full"?"full":(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches?"reduce":"full");document.documentElement.setAttribute("data-motion",r);}catch(_){}})();`;

export function MotionScript({ nonce }: { nonce?: string }) {
  return <script nonce={nonce} dangerouslySetInnerHTML={{ __html: script }} />;
}
