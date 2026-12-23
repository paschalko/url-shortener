import type { ShortLink } from "./api";
import { isPast } from "./dates";

/** Whether a link still works, and if not, why. */
export function linkStatus(link: ShortLink): "open" | "expired" | "full" {
  if (isPast(link.expiresAt)) return "expired";
  if (link.clicksLeft === 0) return "full";
  return "open";
}

/** For example "12 of 50 left", or "Unlimited" when there is no limit. */
export function describeSeats({ maxClicks, clicksLeft }: ShortLink): string {
  return maxClicks === null ? "Unlimited" : `${clicksLeft} of ${maxClicks} left`;
}
