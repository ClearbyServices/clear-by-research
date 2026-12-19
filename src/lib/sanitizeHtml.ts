const BLOCKED_TAGS_REGEX =
  /<\s*\/?\s*(script|style|iframe|object|embed|form|input|button|textarea|select|meta|link|base)\b[^>]*>/gi;

const ALLOWED_TAGS = new Set([
  "a",
  "b",
  "blockquote",
  "br",
  "code",
  "div",
  "em",
  "h1",
  "h2",
  "h3",
  "h4",
  "hr",
  "i",
  "li",
  "ol",
  "p",
  "pre",
  "span",
  "strong",
  "table",
  "tbody",
  "td",
  "th",
  "thead",
  "tr",
  "u",
  "ul",
]);

function isSafeUrl(rawUrl: string, allowRelative = true): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  if (allowRelative && (trimmed.startsWith("/") || trimmed.startsWith("#"))) {
    return !trimmed.startsWith("//");
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function sanitizeAttributes(tagName: string, rawAttrs: string): string {
  const attrs: string[] = [];
  const attrRegex = /([a-zA-Z0-9:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g;
  let match: RegExpExecArray | null;

  while ((match = attrRegex.exec(rawAttrs)) !== null) {
    const name = match[1].toLowerCase();
    const value = match[2] ?? match[3] ?? match[4] ?? "";

    if (name.startsWith("on") || name === "style" || name === "srcdoc") {
      continue;
    }

    if (name === "class") {
      const safeClass = value.replace(/[^a-zA-Z0-9_-s]/g, "").trim();
      if (safeClass) attrs.push(`class="${safeClass}"`);
      continue;
    }

    if (tagName === "a" && name === "href" && isSafeUrl(value, true)) {
      attrs.push(`href="${value.replace(/"/g, "&quot;")}"`);
      attrs.push('rel="noopener noreferrer"');
      continue;
    }

    if (tagName === "a" && name === "target" && value === "_blank") {
      attrs.push('target="_blank"');
    }
  }

  return attrs.length > 0 ? ` ${attrs.join(" ")}` : "";
}

/**
 * Lightweight HTML sanitizer for CMS-managed snippets rendered via dangerouslySetInnerHTML.
 * For untrusted user input, prefer a dedicated DOM sanitizer in a browser context.
 */
export function sanitizeHtml(html: string | null | undefined): string {
  if (!html) return "";

  const withoutBlocked = html.replace(BLOCKED_TAGS_REGEX, "");

  return withoutBlocked.replace(
    /<\s*(\/?)\s*([a-zA-Z0-9-]+)([^>]*)>/g,
    (_full, slash: string, rawTag: string, rawAttrs: string) => {
      const tag = rawTag.toLowerCase();
      if (!ALLOWED_TAGS.has(tag)) {
        return "";
      }

      if (slash === "/") {
        return `</${tag}>`;
      }

      if (tag === "br" || tag === "hr") {
        return `<${tag} />`;
      }

      const safeAttrs = sanitizeAttributes(tag, rawAttrs);
      return `<${tag}${safeAttrs}>`;
    }
  );
}