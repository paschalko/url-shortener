import { LRUCache } from "lru-cache";
import type { RedirectTarget } from "./repository";

interface Options {
  /** How many links to remember before the least recently used one is dropped. */
  maxEntries: number;
  /** How long to trust what we remember before asking the database again. */
  ttlMs: number;
  /** Fetches a link from the database when we don't have it in memory. */
  load: (slug: string) => Promise<RedirectTarget | null>;
}

/**
 * Remembers where popular links go, so most redirects never touch the database.
 *
 * It lives in the server's own memory rather than in something like Redis. With
 * a single server that is both faster, because there is no network trip, and
 * simpler, because there is nothing extra to run. The catch is that several
 * servers would each have their own copy, and an edit made through one could
 * take up to `ttlMs` to be noticed by the others.
 */
export class RedirectCache {
  private readonly links: LRUCache<string, RedirectTarget>;

  /** Database lookups that have started but not finished yet, by slug. */
  private readonly lookupsInProgress = new Map<
    string,
    Promise<RedirectTarget | null>
  >();

  constructor(private readonly options: Options) {
    this.links = new LRUCache({ max: options.maxEntries, ttl: options.ttlMs });
  }

  async get(slug: string): Promise<RedirectTarget | null> {
    const remembered = this.links.get(slug);
    if (remembered) return remembered;

    // Imagine a link goes viral and a thousand people click it in the same
    // instant. Without this check we would send a thousand identical queries.
    // With it, the first person's query is shared by everyone else.
    const alreadyLooking = this.lookupsInProgress.get(slug);
    if (alreadyLooking) return alreadyLooking;

    return this.lookUp(slug);
  }

  /** Forgets a link. Call this whenever a link is edited or deleted. */
  forget(slug: string): void {
    this.links.delete(slug);
    this.lookupsInProgress.delete(slug);
  }

  private async lookUp(slug: string): Promise<RedirectTarget | null> {
    const lookup = this.options.load(slug);
    this.lookupsInProgress.set(slug, lookup);

    try {
      const target = await lookup;

      // While we were waiting, the owner may have edited the link and called
      // forget(). In that case our answer could be the old one, so we still use
      // it for this visitor but we don't remember it.
      const isStillCurrent = this.lookupsInProgress.get(slug) === lookup;

      // Slugs that don't exist are not remembered either. Otherwise somebody
      // guessing random slugs could push all the real links out of memory.
      if (target && isStillCurrent) this.links.set(slug, target);

      return target;
    } finally {
      if (this.lookupsInProgress.get(slug) === lookup) {
        this.lookupsInProgress.delete(slug);
      }
    }
  }
}
