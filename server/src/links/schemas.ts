import { z } from "zod";
import { config } from "../config";
import { isReservedSlug, normalizeSlug, SLUG_PATTERN } from "./slug";
import { isShortLink, MAX_URL_LENGTH, parseHttpUrl } from "./url";

/**
 * Describes what the API accepts. Requests are checked here first, so the rest
 * of the code can trust what it is given. The messages are shown to visitors as
 * they are, so they say how to fix the problem.
 */

const webAddress = z
  .string({ error: "Enter a URL." })
  .trim()
  .min(1, "Enter a URL.")
  .max(MAX_URL_LENGTH, `URLs can be at most ${MAX_URL_LENGTH} characters.`)
  .transform((value, ctx) => {
    const url = parseHttpUrl(value);
    if (!url) {
      ctx.addIssue({
        code: "custom",
        message: "Enter a valid URL that starts with http:// or https://.",
      });
      return z.NEVER;
    }
    if (isShortLink(url, config.shortLinkBaseUrl)) {
      ctx.addIssue({ code: "custom", message: "That is already a short link." });
      return z.NEVER;
    }
    return url;
  });

// Tidy up the slug before checking it, so " Summer " is accepted as "summer".
const slug = z
  .string()
  .transform(normalizeSlug)
  .refine((value) => SLUG_PATTERN.test(value), {
    message:
      "Use 3 to 32 letters, numbers, hyphens or underscores, starting with a letter or number.",
  })
  .refine((value) => !isReservedSlug(value), {
    message: "That ending is reserved. Try another one.",
  });

// The time zone is required. "9 o'clock" on its own is a different moment in
// London than it is in Tokyo.
const expiresAt = z.iso
  .datetime({ offset: true, error: "Enter a valid date and time." })
  .transform((value) => new Date(value))
  .refine((date) => date.getTime() > Date.now(), {
    message: "Choose a time in the future.",
  })
  .nullable();

const maxClicks = z
  .number({ error: "Enter a whole number." })
  .int("Enter a whole number.")
  .min(1, "Allow at least 1 click.")
  .max(1_000_000, "Allow at most 1,000,000 clicks.");

const utmValue = z.string().trim().max(100, "Use at most 100 characters.").optional();

export const createLinkSchema = z.object({
  destinationUrl: webAddress,
  slug: slug.optional(),
  // Only used when the visitor didn't pick a slug of their own.
  slugStyle: z.enum(["random", "friendly"]).default("random"),
  expiresAt: expiresAt.optional(),
  maxClicks: maxClicks.optional(),
  fallbackUrl: webAddress.optional(),
  utm: z
    .object({
      source: utmValue,
      medium: utmValue,
      campaign: utmValue,
    })
    .optional(),
});

/**
 * The slug can't be changed, because that would break every copy of the link
 * that is already out there. Sending null clears the expiry or the fallback.
 */
export const updateLinkSchema = z
  .object({
    destinationUrl: webAddress.optional(),
    expiresAt: expiresAt.optional(),
    fallbackUrl: webAddress.nullable().optional(),
  })
  .refine((body) => Object.values(body).some((value) => value !== undefined), {
    message: "Send destinationUrl, expiresAt or fallbackUrl to change.",
  });

// Everything in a query string arrives as text, so "coerce" turns it into numbers.
export const listLinksSchema = z.object({
  search: z
    .string()
    .trim()
    .max(200)
    // Postgres refuses text with a NUL character in it, so take those out.
    .transform((value) => value.replaceAll("\0", ""))
    .default(""),
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
});

export type CreateLinkInput = z.infer<typeof createLinkSchema>;
export type UpdateLinkInput = z.infer<typeof updateLinkSchema>;
export type ListLinksInput = z.infer<typeof listLinksSchema>;
