/**
 * Inline, render-blocking script that decides the knitted-pin splash (Splash V2)
 * *before* first paint so there is no flash. Kept tiny and dependency-free
 * (mirrors ThemeScript).
 *
 * Contract with `components/pwa/knit-splash.tsx`: if the splash should show,
 * this sets `window.__pcSplash = { show: true }`.
 *
 * Per owner directive (2026-12-08, latest): the splash must appear on **every**
 * cold entry — a new tab, a full refresh, the landing page (`/`), the home page
 * (`/home`), the very first visit, and the invite link on a phone. There is
 * deliberately **no** per-tab "seen" flag so it reappears on each full document
 * load. Because the script is render-blocking and only runs on a full document
 * load, client-side route changes (home → discover → home) do not re-trigger
 * it, which is the intended behaviour.
 *
 * Splash surfaces: `/`, `/home`, and any `/invite/*` link. Skip conditions
 * (spec §11, kept for safety & accessibility): saveData, reduced motion, or a
 * query/hash present (deep/sensitive links still get direct access).
 */
const script = `(function(){try{var n=window.navigator;var saveData=!!(n.connection&&n.connection.saveData);if(saveData)return;var m=null;try{m=localStorage.getItem("planchie-motion");}catch(_){}var reduce=m==="reduce"||(m!=="full"&&!!(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches));if(reduce)return;var p=window.location.pathname||"/";if(p.length>1&&p.charAt(p.length-1)==="/")p=p.slice(0,-1);var show=p==="/"||p==="/home"||p.indexOf("/invite")===0;if(!show)return;if(window.location.search||window.location.hash)return;window.__pcSplash={show:true};}catch(_){}})();`;

export function SplashScript({ nonce }: { nonce?: string }) {
  return <script nonce={nonce} dangerouslySetInnerHTML={{ __html: script }} />;
}
