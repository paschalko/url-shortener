import type { Request } from "express";

/**
 * Chat apps and search engines open links by themselves, for example to show a
 * preview when you paste one. Those are not people, so we don't count them.
 *
 * This catches the ones that say who they are. It isn't meant to stop somebody
 * who is pretending to be a normal browser.
 */
const BOT_NAMES =
  /bot\b|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|headless/i;

export function isRealVisitor(req: Request): boolean {
  // A HEAD request only checks whether a link works. Nobody is reading the page.
  if (req.method !== "GET") return false;
  return !BOT_NAMES.test(req.get("user-agent") ?? "");
}

/**
 * Works out which site the visitor came from, if their browser tells us.
 *
 * We keep only the site name and drop the rest of the address, because full
 * addresses can contain private things such as search terms or reset tokens.
 */
export function referrerHostOf(req: Request): string | null {
  const referrer = req.get("referer");
  if (!referrer) return null;
  try {
    return new URL(referrer).hostname.slice(0, 255) || null;
  } catch {
    return null;
  }
}
