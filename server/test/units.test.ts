import { describe, expect, it, vi } from "vitest";
import { ClickRecorder } from "../src/links/click-recorder";
import { RedirectCache } from "../src/links/redirect-cache";
import type { Click, RedirectTarget } from "../src/links/repository";
import { generateSlug, similarSlugs, SLUG_PATTERN } from "../src/links/slug";
import { parseHttpUrl, withQueryParams } from "../src/links/url";

describe("generateSlug", () => {
  it("makes 8-character slugs that pass our own validation", () => {
    const slugs = Array.from({ length: 1000 }, () => generateSlug("random"));
    expect(slugs.every((s) => s.length === 8 && SLUG_PATTERN.test(s))).toBe(true);
    expect(new Set(slugs).size).toBe(1000);
  });

  it("makes friendly slugs you can say out loud", () => {
    const slugs = Array.from({ length: 1000 }, () => generateSlug("friendly"));
    expect(slugs.every((s) => /^[a-z]+-[a-z]+-\d{3}$/.test(s) && SLUG_PATTERN.test(s))).toBe(true);
  });
});

describe("similarSlugs", () => {
  it.each(["abc", "a".repeat(32)])("only suggests valid slugs for %s", (slug) => {
    expect(similarSlugs(slug).every((s) => SLUG_PATTERN.test(s))).toBe(true);
  });
});

describe("parseHttpUrl", () => {
  it.each(["javascript:alert(1)", "data:text/html,x", "ftp://a.com", "example.com", ""])(
    "rejects %s",
    (value) => expect(parseHttpUrl(value)).toBeNull(),
  );
});

describe("withQueryParams", () => {
  const add = (url: string, params: Record<string, string | undefined>) =>
    withQueryParams(new URL(url), params);

  it("keeps the existing query and the fragment as they were", () => {
    expect(add("https://a.com/p?sig=a%20b+c&flag#top", { utm_source: "x y" })).toBe(
      "https://a.com/p?sig=a%20b+c&flag&utm_source=x%20y#top",
    );
  });

  it("replaces a parameter that is already there and skips empty ones", () => {
    expect(
      add("https://a.com/?utm_source=old&id=1", { utm_source: "new", utm_medium: "" }),
    ).toBe("https://a.com/?id=1&utm_source=new");
  });
});

describe("RedirectCache", () => {
  const target = (destinationUrl: string): RedirectTarget => ({
    id: "1",
    destinationUrl,
    expiresAt: null,
    fallbackUrl: null,
    maxClicks: null,
  });
  const createCache = (load: (slug: string) => Promise<RedirectTarget | null>) =>
    new RedirectCache({ maxEntries: 2, ttlMs: 60_000, load });

  it("loads once for concurrent and later reads", async () => {
    const load = vi.fn(async () => target("https://a.com/"));
    const cache = createCache(load);
    await Promise.all([cache.get("a"), cache.get("a"), cache.get("a")]);
    await cache.get("a");
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("does not store a result that was loaded before the link changed", async () => {
    let finishFirstLoad!: (t: RedirectTarget) => void;
    const load = vi
      .fn()
      .mockReturnValueOnce(new Promise((resolve) => (finishFirstLoad = resolve)))
      .mockResolvedValue(target("https://new.com/"));
    const cache = createCache(load);

    const early = cache.get("a");
    cache.forget("a");
    finishFirstLoad(target("https://old.com/"));
    await early;

    expect((await cache.get("a"))?.destinationUrl).toBe("https://new.com/");
  });

  it("evicts the least recently used link and does not store misses", async () => {
    const load = vi.fn(async (slug: string) =>
      slug === "missing" ? null : target(`https://${slug}.com/`),
    );
    const cache = createCache(load);
    for (const slug of ["a", "b", "a", "missing", "c"]) await cache.get(slug);
    load.mockClear();
    await cache.get("a");
    expect(load).not.toHaveBeenCalled();
    await cache.get("b");
    expect(load).toHaveBeenCalledTimes(1);
  });
});

describe("ClickRecorder", () => {
  it("keeps clicks when saving fails and writes them next time", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const save = vi.fn().mockRejectedValueOnce(new Error("db down")).mockResolvedValue(undefined);
    const recorder = new ClickRecorder(save);
    const click: Click = { linkId: "1", clickedAt: new Date(), referrerHost: null };
    recorder.record(click);
    await recorder.saveNow();
    await recorder.saveNow();
    await recorder.saveNow();
    expect(save).toHaveBeenCalledTimes(2);
    expect(save).toHaveBeenLastCalledWith([click]);
    consoleError.mockRestore();
  });
});
