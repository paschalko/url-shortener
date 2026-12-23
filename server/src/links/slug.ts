import { randomInt } from "crypto";

/**
 * Everything about slugs, the part of a short link after the slash.
 *
 * A slug can come from three places: we make up a random one, we make up a
 * friendly one that is easy to say out loud, or the visitor picks their own.
 */

const RANDOM_SLUG_LENGTH = 8;
const MAX_SLUG_LENGTH = 32;

/** 3 to 32 characters, and the first one has to be a letter or a number. */
export const SLUG_PATTERN = /^[a-z0-9][a-z0-9_-]{2,31}$/;

// We leave out 0 and o, and 1, l and i, because they are easy to mix up when
// someone reads a link out or copies it from paper. That still leaves 31
// characters, and 31 to the power of 8 is about 850 billion slugs.
const RANDOM_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

// These words are paths the server uses itself, or is likely to want one day.
// If a visitor could claim "api", their link would never be reachable.
const RESERVED_SLUGS = new Set([
  "api",
  "api-docs",
  "health",
  "admin",
  "assets",
  "static",
]);

const MOODS = [
  "breezy", "bold", "bright", "calm", "cosy", "curious", "daring", "dreamy",
  "gentle", "golden", "happy", "jolly", "lucky", "mellow", "merry", "mighty",
  "nimble", "quiet", "rapid", "shiny", "sleepy", "snug", "speedy", "sunny",
  "swift", "tidy", "upbeat", "wandering", "warm", "witty",
];

const CITIES = [
  "accra", "athens", "bali", "berlin", "bogota", "boston", "cairo", "dakar",
  "delhi", "dublin", "geneva", "hanoi", "havana", "kyoto", "lagos", "lima",
  "lisbon", "london", "madrid", "malta", "miami", "nairobi", "oslo", "paris",
  "porto", "prague", "rome", "seoul", "sydney", "tokyo",
];

export type SlugStyle = "random" | "friendly";

function pickFrom<T>(items: ArrayLike<T>): T {
  return items[randomInt(items.length)];
}

function randomSlug(): string {
  let slug = "";
  while (slug.length < RANDOM_SLUG_LENGTH) {
    slug += pickFrom(RANDOM_ALPHABET);
  }
  return slug;
}

/**
 * Makes slugs such as "cosy-lisbon-427".
 *
 * There are about 800,000 of these, which is far fewer than the random kind.
 * That makes them easier to guess, so random stays the default.
 */
function friendlySlug(): string {
  const number = randomInt(100, 1000);
  return `${pickFrom(MOODS)}-${pickFrom(CITIES)}-${number}`;
}

export function generateSlug(style: SlugStyle): string {
  return style === "friendly" ? friendlySlug() : randomSlug();
}

/**
 * Comes up with alternatives for a slug that is already taken. These are only
 * ideas: the caller still has to check which of them are free.
 */
export function similarSlugs(slug: string): string[] {
  // Leave enough room for the longest thing we might add to the end.
  const longestEnding = "-nairobi".length;
  const base = slug.slice(0, MAX_SLUG_LENGTH - longestEnding);
  return [
    `${base}-${pickFrom(CITIES)}`,
    `${base}-${randomInt(10, 100)}`,
    `my-${base}`,
    `${base}-${randomInt(100, 1000)}`,
  ];
}

/** Capital letters don't matter: /Summer and /summer are the same link. */
export function normalizeSlug(slug: string): string {
  return slug.trim().toLowerCase();
}

export function isReservedSlug(slug: string): boolean {
  return RESERVED_SLUGS.has(slug);
}
