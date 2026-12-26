/**
 * Inline, render-blocking script that applies the saved theme before first paint,
 * so there is no flash of the wrong theme. Kept tiny and dependency-free.
 *
 * Default is "system" (follows the OS). The user can pin day/night; the choice
 * is stored under "planchie-theme". No auto sunset switching.
 */
const script = `(function(){try{var k="planchie-theme";var s=localStorage.getItem(k);var m=(s==="day"||s==="night"||s==="system")?s:"system";var r=m==="system"?(window.matchMedia("(prefers-color-scheme: dark)").matches?"night":"day"):m;var e=document.documentElement;e.setAttribute("data-theme",r);e.style.colorScheme=r==="night"?"dark":"light";}catch(_){}})();`;

export function ThemeScript({ nonce }: { nonce?: string }) {
  return <script nonce={nonce} dangerouslySetInnerHTML={{ __html: script }} />;
}
