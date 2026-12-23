import { config } from "../config";
import { ApiError } from "../errors";
import { ClickRecorder } from "./click-recorder";
import { LiveClicks } from "./live-clicks";
import { RedirectCache } from "./redirect-cache";
import * as repository from "./repository";
import type { LinkRow, LinkStats, LinkWithClicks } from "./repository";
import type { CreateLinkInput, ListLinksInput, UpdateLinkInput } from "./schemas";
import { generateSlug, similarSlugs, type SlugStyle } from "./slug";
import { withQueryParams } from "./url";

/**
 * What the app does with links. The routes deal with HTTP, the repository deals
 * with SQL, and the decisions in between are made here.
 */

const MAX_SLUG_ATTEMPTS = 5;

// The whole server shares one of each of these.
export const redirectCache = new RedirectCache({
  maxEntries: config.cacheMaxEntries,
  ttlMs: config.cacheTtlMs,
  load: repository.findRedirectTarget,
});
export const clickRecorder = new ClickRecorder(repository.insertClicks);
export const liveClicks = new LiveClicks();

/** Picks the fields we want to share. The owner hash and ids stay with us. */
function toResponse(link: LinkWithClicks) {
  const clicksLeft =
    link.maxClicks === null ? null : link.maxClicks - link.usedClicks;

  return {
    slug: link.slug,
    shortUrl: `${config.shortLinkBaseUrl}/${link.slug}`,
    destinationUrl: link.destinationUrl,
    expiresAt: link.expiresAt,
    fallbackUrl: link.fallbackUrl,
    createdAt: link.createdAt,
    clickCount: link.clickCount,
    maxClicks: link.maxClicks,
    clicksLeft,
  };
}

type LinkResponse = ReturnType<typeof toResponse>;

/**
 * We give the same answer whether a link doesn't exist or belongs to someone
 * else. Otherwise people could use the API to find out which slugs are in use.
 */
function linkNotFound(): ApiError {
  return new ApiError(404, "NOT_FOUND", "We could not find that link.");
}

async function findOwnedLink(ownerHash: string, slug: string): Promise<LinkWithClicks> {
  const link = await repository.findOwnedLink(ownerHash, slug);
  if (!link) throw linkNotFound();
  return link;
}

export async function createLink(
  ownerHash: string,
  input: CreateLinkInput,
): Promise<LinkResponse> {
  const newLink = {
    ownerHash,
    expiresAt: input.expiresAt ?? null,
    fallbackUrl: input.fallbackUrl?.href ?? null,
    maxClicks: input.maxClicks ?? null,
    destinationUrl: withQueryParams(input.destinationUrl, {
      utm_source: input.utm?.source,
      utm_medium: input.utm?.medium,
      utm_campaign: input.utm?.campaign,
    }),
  };

  const link = input.slug
    ? await insertWithChosenSlug(newLink, input.slug)
    : await insertWithGeneratedSlug(newLink, input.slugStyle);

  return toResponse({ ...link, clickCount: 0 });
}

type NewLink = Omit<repository.NewLinkRow, "slug">;

async function insertWithChosenSlug(newLink: NewLink, slug: string): Promise<LinkRow> {
  const link = await repository.insertLink({ ...newLink, slug });
  if (link) return link;

  // Rather than just saying no, offer a few names that are free right now.
  const ideas = similarSlugs(slug);
  const taken = await repository.findTakenSlugs(ideas);
  const suggestions = ideas.filter((idea) => !taken.has(idea)).slice(0, 3);

  const message = `"${slug}" is already taken. Try another ending.`;
  throw new ApiError(409, "SLUG_TAKEN", message, {
    fields: { slug: message },
    suggestions,
  });
}

/**
 * We don't ask "is this slug free?" before saving, because somebody else could
 * take it between the question and the save. We just try to save it, let the
 * database refuse duplicates, and try a new one if that happens.
 */
async function insertWithGeneratedSlug(
  newLink: NewLink,
  style: SlugStyle,
): Promise<LinkRow> {
  for (let attempt = 1; attempt <= MAX_SLUG_ATTEMPTS; attempt++) {
    const link = await repository.insertLink({ ...newLink, slug: generateSlug(style) });
    if (link) return link;
  }
  throw new Error(`No free slug found after ${MAX_SLUG_ATTEMPTS} attempts`);
}

export async function listLinks(ownerHash: string, input: ListLinksInput) {
  const { links, total } = await repository.listOwnedLinks(ownerHash, input);
  return {
    links: links.map(toResponse),
    total,
    page: input.page,
    pageSize: input.pageSize,
  };
}

export async function getLink(ownerHash: string, slug: string): Promise<LinkResponse> {
  return toResponse(await findOwnedLink(ownerHash, slug));
}

export async function getStats(ownerHash: string, slug: string): Promise<LinkStats> {
  const link = await findOwnedLink(ownerHash, slug);
  return repository.getLinkStats(link.id);
}

/** Checks that you own the link before letting you watch it. */
export async function watchClicks(
  ownerHash: string,
  slug: string,
  onClick: Parameters<LiveClicks["watch"]>[1],
): Promise<() => void> {
  const link = await findOwnedLink(ownerHash, slug);
  return liveClicks.watch(link.id, onClick);
}

export async function updateLink(
  ownerHash: string,
  slug: string,
  input: UpdateLinkInput,
): Promise<LinkResponse> {
  const updated = await repository.updateOwnedLink(ownerHash, slug, {
    destinationUrl: input.destinationUrl?.href,
    expiresAt: input.expiresAt,
    // undefined means "leave it alone" and null means "remove it", so we have to
    // be careful not to turn one into the other here.
    fallbackUrl: input.fallbackUrl === null ? null : input.fallbackUrl?.href,
  });
  if (!updated) throw linkNotFound();

  // Without this, visitors would keep going to the old address for a while.
  redirectCache.forget(slug);
  return getLink(ownerHash, slug);
}

export async function deleteLink(ownerHash: string, slug: string): Promise<void> {
  const deleted = await repository.updateOwnedLink(ownerHash, slug, {
    deletedAt: new Date(),
  });
  if (!deleted) throw linkNotFound();

  redirectCache.forget(slug);
}
