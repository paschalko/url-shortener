export const INVALID_URL_MESSAGE =
  "Enter a full web address, such as https://example.com/page.";

/**
 * Turns what someone typed into a full http(s) URL, or returns null.
 * "example.com/page" is accepted and gets https://, because people paste that.
 */
export function parseUrlInput(input: string): string | null {
  const value = input.trim();
  const hasScheme = /^[a-z][a-z\d+.-]*:\/\//i.test(value);
  try {
    const url = new URL(hasScheme ? value : `https://${value}`);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    // Without a scheme, a lone word is far more likely a typo than a host.
    if (!hasScheme && (!url.hostname.includes(".") || url.username)) return null;
    return url.href;
  } catch {
    return null;
  }
}

/** Drops the scheme for display. */
export const withoutScheme = (url: string) => url.replace(/^https?:\/\//, "");

/** Splits "http://short.link/abc" into "short.link" and "abc". */
export function splitShortUrl(shortUrl: string): { host: string; ending: string } {
  const { host, pathname } = new URL(shortUrl);
  return { host, ending: pathname.slice(1) };
}
