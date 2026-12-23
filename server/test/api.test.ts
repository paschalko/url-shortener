import type { AddressInfo } from "net";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { db } from "../src/db/knex";
import { clickRecorder } from "../src/links/service";

const app = createApp();
const ALICE = "alice".padEnd(32, "0");
const BOB = "bob".padEnd(32, "0");
const DESTINATION = "https://example.com/flights?from=LHR";
const inOneHour = () => new Date(Date.now() + 3_600_000).toISOString();

const create = (body: object, owner = ALICE) =>
  request(app).post("/api/links").set("X-Owner-Token", owner).send(body);

beforeEach(async () => {
  await db.raw("truncate links cascade");
});
afterAll(() => db.destroy());

describe("creating links", () => {
  it("returns an 8-character short link that redirects", async () => {
    const { status, body } = await create({ destinationUrl: DESTINATION });
    expect(status).toBe(201);
    expect(body.link.slug).toHaveLength(8);
    expect(body.link.shortUrl).toBe(`http://sho.rt/${body.link.slug}`);

    const redirect = await request(app).get(`/${body.link.slug}`);
    expect(redirect.status).toBe(302);
    expect(redirect.headers.location).toBe(DESTINATION);
    expect(redirect.headers["cache-control"]).toBe("no-store");
  });

  it("adds UTM parameters to the destination", async () => {
    const { body } = await create({
      destinationUrl: DESTINATION,
      utm: { source: "newsletter", campaign: "summer sale" },
    });
    expect(body.link.destinationUrl).toBe(
      `${DESTINATION}&utm_source=newsletter&utm_campaign=summer%20sale`,
    );
  });

  it("treats custom slugs as case-insensitive and rejects duplicates", async () => {
    await create({ destinationUrl: DESTINATION, slug: "Summer-26" });
    expect((await request(app).get("/SUMMER-26")).status).toBe(302);

    const duplicate = await create({ destinationUrl: DESTINATION, slug: "summer-26" }, BOB);
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe("SLUG_TAKEN");
    expect(duplicate.body.error.fields.slug).toContain("already taken");

    const [suggestion] = duplicate.body.error.suggestions;
    expect((await create({ destinationUrl: DESTINATION, slug: suggestion }, BOB)).status).toBe(201);
  });

  it.each([
    [{}, "destinationUrl"],
    [{ destinationUrl: "not a url" }, "destinationUrl"],
    [{ destinationUrl: "javascript:alert(1)" }, "destinationUrl"],
    [{ destinationUrl: "http://sho.rt/abc" }, "destinationUrl"],
    [{ destinationUrl: DESTINATION, slug: "a b" }, "slug"],
    [{ destinationUrl: DESTINATION, slug: "api" }, "slug"],
    [{ destinationUrl: DESTINATION, expiresAt: "2020-01-01T00:00:00Z" }, "expiresAt"],
    [{ destinationUrl: DESTINATION, expiresAt: "tomorrow" }, "expiresAt"],
    [{ destinationUrl: DESTINATION, fallbackUrl: "nope" }, "fallbackUrl"],
    [{ destinationUrl: DESTINATION, maxClicks: 0 }, "maxClicks"],
    [{ destinationUrl: DESTINATION, maxClicks: 1.5 }, "maxClicks"],
  ])("rejects %j", async (body, field) => {
    const res = await create(body);
    expect(res.status).toBe(400);
    expect(res.body.error.fields).toHaveProperty(field);
  });

  it("rejects malformed JSON and a missing owner token", async () => {
    const malformed = await request(app)
      .post("/api/links")
      .set("X-Owner-Token", ALICE)
      .type("json")
      .send("{");
    expect(malformed.status).toBe(400);
    expect((await request(app).get("/api/links")).status).toBe(401);
  });
});

describe("following links", () => {
  it("returns 404 for unknown and malformed slugs", async () => {
    expect((await request(app).get("/nothere1")).status).toBe(404);
    expect((await request(app).get("/favicon.ico")).status).toBe(404);
  });

  it("returns 410 after expiry, even when the link is already cached", async () => {
    const expiresAt = new Date(Date.now() + 400).toISOString();
    await create({ destinationUrl: DESTINATION, slug: "brief", expiresAt });
    expect((await request(app).get("/brief")).status).toBe(302);
    await new Promise((resolve) => setTimeout(resolve, 450));
    expect((await request(app).get("/brief")).status).toBe(410);
  });

  it("counts people but not bots or HEAD requests", async () => {
    await create({ destinationUrl: DESTINATION, slug: "counted" });
    await request(app)
      .get("/counted")
      .set("Referer", "https://news.example/post?id=1");
    await request(app).get("/counted").set("User-Agent", "Slackbot-LinkExpanding 1.0");
    await request(app).head("/counted");
    await clickRecorder.saveNow();

    const get = (path: string) => request(app).get(path).set("X-Owner-Token", ALICE);
    expect((await get("/api/links/counted")).body.link.clickCount).toBe(1);
    const { stats } = (await get("/api/links/counted/stats")).body;
    expect(stats.referrers).toEqual([{ host: "news.example", clicks: 1 }]);
    expect(stats.daily).toHaveLength(30);
    expect(stats.daily.at(-1)).toEqual({
      date: new Date().toISOString().slice(0, 10),
      clicks: 1,
    });
  });
});

describe("links with limited seats", () => {
  it("lets in exactly as many people as there are seats, even all at once", async () => {
    await create({ destinationUrl: DESTINATION, slug: "limited", maxClicks: 5 });

    const visits = await Promise.all(
      Array.from({ length: 20 }, () => request(app).get("/limited")),
    );
    const statuses = visits.map((visit) => visit.status);
    expect(statuses.filter((status) => status === 302)).toHaveLength(5);
    expect(statuses.filter((status) => status === 410)).toHaveLength(15);

    const { body } = await request(app).get("/api/links/limited").set("X-Owner-Token", ALICE);
    expect(body.link).toMatchObject({ maxClicks: 5, clicksLeft: 0 });
  });

  it("doesn't let a chat preview take a seat or see the destination", async () => {
    await create({ destinationUrl: DESTINATION, slug: "single", maxClicks: 1 });
    const preview = await request(app).get("/single").set("User-Agent", "Slackbot 1.0");
    expect(preview.status).toBe(200);
    expect(preview.text).not.toContain("example.com");
    expect((await request(app).get("/single")).status).toBe(302);
  });
});

describe("backup destinations", () => {
  const FALLBACK = "https://example.com/other-dates";

  it("sends late visitors there once the link is full, without counting them", async () => {
    await create({ destinationUrl: DESTINATION, slug: "backup", maxClicks: 1, fallbackUrl: FALLBACK });
    expect((await request(app).get("/backup")).headers.location).toBe(DESTINATION);
    expect((await request(app).get("/backup")).headers.location).toBe(FALLBACK);

    await clickRecorder.saveNow();
    const { body } = await request(app).get("/api/links/backup").set("X-Owner-Token", ALICE);
    expect(body.link).toMatchObject({ fallbackUrl: FALLBACK, clickCount: 1 });
  });

  it("can be removed, and stays put when something else is edited", async () => {
    await create({ destinationUrl: DESTINATION, slug: "backup", fallbackUrl: FALLBACK });
    const edit = async (changes: object) =>
      (await request(app).patch("/api/links/backup").set("X-Owner-Token", ALICE).send(changes)).body.link;
    expect((await edit({ expiresAt: inOneHour() })).fallbackUrl).toBe(FALLBACK);
    expect((await edit({ fallbackUrl: null })).fallbackUrl).toBeNull();
  });
});

describe("watching clicks live", () => {
  it("sends a click to the owner while the connection is open", async () => {
    await create({ destinationUrl: DESTINATION, slug: "watched" });
    const server = app.listen(0);
    const { port } = server.address() as AddressInfo;
    const hangUp = new AbortController();

    const stream = await fetch(`http://localhost:${port}/api/links/watched/live`, {
      headers: { "X-Owner-Token": ALICE },
      signal: hangUp.signal,
    });
    await request(app).get("/watched").set("Referer", "https://news.example/");

    let received = "";
    for await (const chunk of stream.body!) {
      received += Buffer.from(chunk).toString();
      if (received.includes("event: click")) break;
    }
    expect(received).toContain('"referrerHost":"news.example"');

    hangUp.abort();
    server.close();
  });

  it("refuses to show someone else's clicks", async () => {
    await create({ destinationUrl: DESTINATION, slug: "watched" });
    const res = await request(app).get("/api/links/watched/live").set("X-Owner-Token", BOB);
    expect(res.status).toBe(404);
  });
});

describe("managing links", () => {
  it("applies an edit to the very next redirect", async () => {
    await create({ destinationUrl: DESTINATION, slug: "edited" });
    await request(app).get("/edited");
    const expiresAt = inOneHour();
    const { body } = await request(app)
      .patch("/api/links/edited")
      .set("X-Owner-Token", ALICE)
      .send({ destinationUrl: "https://new.example/", expiresAt });
    expect(body.link).toMatchObject({ destinationUrl: "https://new.example/", expiresAt });
    expect((await request(app).get("/edited")).headers.location).toBe("https://new.example/");
  });

  it("stops a deleted link at once and keeps its slug reserved", async () => {
    await create({ destinationUrl: DESTINATION, slug: "removed" });
    await request(app).get("/removed");
    const res = await request(app).delete("/api/links/removed").set("X-Owner-Token", ALICE);
    expect(res.status).toBe(204);
    expect((await request(app).get("/removed")).status).toBe(404);
    expect((await create({ destinationUrl: DESTINATION, slug: "removed" }, BOB)).status).toBe(409);
  });

  it("hides links from other owners", async () => {
    await create({ destinationUrl: DESTINATION, slug: "private" });
    const asBob = (method: "get" | "patch" | "delete", path: string) =>
      request(app)[method](path).set("X-Owner-Token", BOB);

    expect((await asBob("get", "/api/links")).body.total).toBe(0);
    expect((await asBob("get", "/api/links/private")).status).toBe(404);
    expect((await asBob("get", "/api/links/private/stats")).status).toBe(404);
    expect((await asBob("delete", "/api/links/private")).status).toBe(404);
    expect(
      (await asBob("patch", "/api/links/private").send({ expiresAt: null })).status,
    ).toBe(404);
  });

  it("searches and pages, newest first", async () => {
    for (const slug of ["one", "two", "off_er"]) await create({ destinationUrl: DESTINATION, slug });
    const list = async (query: string) =>
      (await request(app).get(`/api/links?${query}`).set("X-Owner-Token", ALICE)).body;

    const secondPage = await list("page=2&pageSize=2");
    expect(secondPage.total).toBe(3);
    expect(secondPage.links.map((l: { slug: string }) => l.slug)).toEqual(["one"]);
    // "_" must be matched literally, not as a SQL wildcard.
    expect((await list("search=_")).total).toBe(1);
  });
});
