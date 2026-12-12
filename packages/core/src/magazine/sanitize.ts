/**
 * Server-side HTML sanitizer for magazine body content.
 *
 * Why own a regex tokenizer instead of a dependency: the surface is tiny
 * (a fixed allowlist), the project rule is to justify every dependency, and
 * DOMPurify does not run server-side without jsdom. The sanitizer is tested
 * against XSS vectors in sanitize.test.ts.
 *
 * Policy (fail-closed):
 *  - Allowed inline: a, strong, em, b, i, u, s, code
 *  - Allowed block: p, h2, h3, h4, ul, ol, li, blockquote, figure,
 *    figcaption, table, thead, tbody, tr, th, td  (+ br, hr)
 *  - Allowed attribute: `href` on <a> only, and only http(s)://, "/", or "#"
 *    targets. Everything else (style, class, id, event handlers…) is dropped.
 *  - script/style/iframe/object/embed/svg/math/… are removed with their
 *    content; dangerous standalone openers are removed too.
 *  - Unknown block-level tags become paragraph separators; unknown inline
 *    tags are unwrapped. All text is HTML-escaped.
 *  - Comments and CDATA are removed.
 *
 * Paragraph rule: only *bare* text (text not inside an allowed inline tag,
 * or text the source explicitly placed inside a <p>) gets wrapped in <p>.
 * Inline content at top level keeps its tags untouched.
 *
 * Safety invariant: every emitted tag comes from the allowlist, all text is
 * escaped, and no attribute reaches the output unvalidated. Malformed-but-
 * harmless output (stray closers) is acceptable for hostile input.
 */

const ALLOWED_BLOCK = new Set([
  "p", "h2", "h3", "h4", "ul", "ol", "li", "blockquote", "figure",
  "figcaption", "table", "thead", "tbody", "tr", "th", "td", "br", "hr",
]);

const ALLOWED_INLINE = new Set(["a", "strong", "em", "b", "i", "u", "s", "code"]);

/** Removed entirely, including their content. */
const STRIP_TAGS = new Set([
  "script", "style", "iframe", "object", "embed", "svg", "math", "template",
  "noscript", "video", "audio", "canvas", "picture", "source", "track", "form",
  "input", "textarea", "select", "option", "button", "head", "html", "body",
  "title", "meta", "link", "base",
]);

/** Unknown tags that become paragraph separators (their inner text survives). */
const BLOCK_SEPARATORS = new Set([
  "div", "section", "article", "header", "footer", "main", "aside", "nav",
  "details", "summary", "dialog", "menu", "fieldset", "legend", "address",
  "center", "dir",
]);

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Sanitize an <a href>: only safe absolute/relative/anchor targets. */
function safeHref(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const href = raw.trim();
  if (href.length === 0) return null;
  if (/^https?:\/\/[^\s"']+$/i.test(href)) return href;
  if (/^\/[^\s"']*$/.test(href)) return href;
  if (/^#[^\s"']*$/.test(href)) return href;
  return null;
}

const TAG_RE = /(<\/?)([a-zA-Z][a-zA-Z0-9]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g;

export function sanitizeBodyHtml(raw: string): string {
  if (!raw) return "";

  const s = raw
    // Comments and CDATA first — anything inside them dies.
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, "")
    // Full element removal (open → close).
    .replace(
      /<(script|style|iframe|object|embed|svg|math|template|noscript|video|audio|canvas|form|textarea|select|head|html|body|title)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,
      "",
    )
    // Dangerous tags with no closing tag → opener removed, content kept as text.
    .replace(/<(script|style|iframe|object|embed|svg|math|canvas|template)\b[^>]*\/?>/gi, "")
    // Event handlers and other prohibited attributes, everywhere they appear.
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]*)/gi, "")
    .replace(/\sstyle\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]*)/gi, "")
    .replace(/\sid\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]*)/gi, "")
    .replace(/\starget\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]*)/gi, "");

  const parts: string[] = [];
  // Inline content (text + inline tags) awaiting a paragraph decision.
  let pending: string[] = [];
  // Real blocks currently open (h2, ul, li, blockquote… and unknown separators).
  const blockStack: string[] = [];
  // Inline tags currently open inside `pending`.
  const inlineStack: string[] = [];
  // True when `pending` contains text that was outside any inline tag.
  let bareText = false;
  // True when the source explicitly opened a <p> since the last flush.
  let sourcePara = false;

  const flush = () => {
    let content = pending.join("");
    // Close any inline tag left open — never leak an unclosed tag across
    // a paragraph boundary.
    while (inlineStack.length > 0) content += `</${inlineStack.pop()}>`;
    pending = [];
    // Only a *real* block (h2, li, blockquote…) suppresses the <p> wrap;
    // unknown separators were removed, so their content must become paragraphs.
    const insideRealBlock = blockStack.some((t) => !BLOCK_SEPARATORS.has(t));
    const wrap = sourcePara || (bareText && !insideRealBlock);
    bareText = false;
    sourcePara = false;
    if (!content.trim()) return;
    parts.push(wrap ? `<p>${content}</p>` : content);
  };

  /** Pop blocks until `tag` is closed; returns true when it matched. */
  const popBlock = (tag: string): boolean => {
    flush();
    while (blockStack.length > 0) {
      const top = blockStack.pop()!;
      if (top === tag) return true;
      if (!BLOCK_SEPARATORS.has(top)) parts.push(`</${top}>`);
    }
    return false;
  };

  TAG_RE.lastIndex = 0;
  let lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = TAG_RE.exec(s)) !== null) {
    const textBefore = s.slice(lastIndex, m.index);
    if (textBefore) {
      pending.push(escapeHtml(textBefore));
      if (inlineStack.length === 0) bareText = true;
    }
    lastIndex = TAG_RE.lastIndex;

    const closing = m[1] === "</";
    const tag = (m[2] ?? "").toLowerCase();
    const attrs = m[3] ?? "";

    if (STRIP_TAGS.has(tag)) continue;

    if (closing) {
      if (ALLOWED_BLOCK.has(tag)) {
        if (tag === "p") {
          flush();
          continue;
        }
        if (tag === "br") {
          pending.push("<br />");
          continue;
        }
        // A stray </h2>/</ul>/… never wraps bare text in a <p>: popBlock
        // flushes first, so ordering holds.
        if (popBlock(tag)) parts.push(`</${tag}>`);
        continue;
      }
      if (ALLOWED_INLINE.has(tag)) {
        const idx = inlineStack.lastIndexOf(tag);
        if (idx >= 0) inlineStack.splice(idx, 1);
        pending.push(`</${tag}>`);
        continue;
      }
      if (BLOCK_SEPARATORS.has(tag)) popBlock(tag);
      continue;
    }

    // ── Opening tags ──────────────────────────────────────────────────
    if (ALLOWED_INLINE.has(tag)) {
      if (tag === "a") {
        const hrefMatch = /href\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(attrs);
        const href = safeHref(hrefMatch ? (hrefMatch[1] ?? hrefMatch[2]) : null);
        if (href) pending.push(`<a href="${escapeHtml(href)}">`);
        else pending.push("<a>");
      } else {
        pending.push(`<${tag}>`);
      }
      inlineStack.push(tag);
      continue;
    }

    if (ALLOWED_BLOCK.has(tag)) {
      if (tag === "p") {
        flush(); // paragraph boundary — the source wants a paragraph here
        sourcePara = true;
        continue;
      }
      if (tag === "br") {
        pending.push("<br />");
        continue;
      }
      if (tag === "hr") {
        flush();
        parts.push("<hr />");
        continue;
      }
      // Real block (h2, ul, li, blockquote…) — emit opener, keep stacking.
      flush();
      blockStack.push(tag);
      parts.push(`<${tag}>`);
      continue;
    }

    if (BLOCK_SEPARATORS.has(tag)) {
      flush(); // unknown block → paragraph separator
      blockStack.push(tag);
    }
    // Unknown inline tags are unwrapped — content stays.
  }

  const tail = s.slice(lastIndex);
  if (tail) {
    pending.push(escapeHtml(tail));
    if (inlineStack.length === 0) bareText = true;
  }

  flush();
  // Auto-close whatever real blocks stayed open.
  while (blockStack.length > 0) {
    const tag = blockStack.pop()!;
    if (!BLOCK_SEPARATORS.has(tag)) parts.push(`</${tag}>`);
  }

  return parts.join("").trim();
}

/** Build a plain text excerpt from sanitized HTML (for cards, SEO, a11y). */
export function excerptFromHtml(html: string, maxLen = 200): string {
  const text = sanitizeBodyHtml(html)
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen).trimEnd()}…`;
}