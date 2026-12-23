export const MAX_URL_LENGTH = 2048;

/**
 * Reads a web address, or returns null if it isn't one.
 *
 * Only http and https are allowed. Something like "javascript:..." is a valid
 * URL as well, but sending visitors there could run code in their browser.
 */
export function parseHttpUrl(value: string): URL | null {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}

/**
 * Checks whether an address points back at us. Shortening a short link is
 * pointless at best, and two that point at each other would go round forever.
 */
export function isShortLink(url: URL, shortLinkBaseUrl: string): boolean {
  return url.host === new URL(shortLinkBaseUrl).host;
}

/**
 * Adds parameters to the end of an address, for example utm_source=newsletter.
 * If one is already there with the same name, the new value replaces it.
 *
 * JavaScript has URLSearchParams for this, but it rewrites the parameters that
 * were already there, turning "%20" into "+" and so on. Some addresses are
 * signed, such as private download links, and they stop working if even one
 * character changes. So we leave the existing part exactly as it was.
 */
export function withQueryParams(
  url: URL,
  params: Record<string, string | undefined>,
): string {
  // Skip the ones the visitor left empty.
  const entries = Object.entries(params).filter(
    (entry): entry is [string, string] => Boolean(entry[1]),
  );
  const replaced = new Set(entries.map(([name]) => name));

  const kept = url.search
    .slice(1)
    .split("&")
    .filter((pair) => pair && !replaced.has(pair.split("=")[0]));
  const added = entries.map(
    ([name, value]) => `${name}=${encodeURIComponent(value)}`,
  );

  const result = new URL(url);
  result.search = [...kept, ...added].join("&");
  return result.href;
}
