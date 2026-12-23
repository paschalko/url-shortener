import type { ShortLink } from "./api";
import { isPast } from "./dates";

export type LinkStatus = "open" | "lastSeats" | "full" | "expired";

/** Whether a link still works, and if not, why. */
export function linkStatus({ expiresAt, clicksLeft, maxClicks }: ShortLink): LinkStatus {
  if (isPast(expiresAt)) return "expired";
  if (clicksLeft === null || maxClicks === null) return "open";
  if (clicksLeft === 0) return "full";
  // "Last seats" means a tenth is left. A link for one person starts out with
  // one seat, and calling that the last one from the start would be silly.
  return clicksLeft < maxClicks && clicksLeft <= Math.ceil(maxClicks / 10) ? "lastSeats" : "open";
}

/**
 * Updates a link's numbers after a live click. We work them out here instead of
 * asking the server again, so they move the moment it happens.
 */
export function countClick(link: ShortLink): ShortLink {
  return {
    ...link,
    clickCount: link.clickCount + 1,
    clicksLeft: link.clicksLeft === null ? null : Math.max(0, link.clicksLeft - 1),
  };
}

/** For example "12 of 50 left", or "Unlimited" when there is no limit. */
export function describeSeats({ maxClicks, clicksLeft }: ShortLink): string {
  return maxClicks === null ? "Unlimited" : `${clicksLeft} of ${maxClicks} left`;
}
