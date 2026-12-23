import { randomBytes } from "crypto";
import { lookup } from "dns/promises";

/**
 * Checks the app that is running right now, the way a visitor would use it.
 *
 * The other tests start their own copy of the server with a test database. This
 * one talks to the real thing, so it also notices when Docker, the settings or
 * the database aren't right. It removes the links it makes when it's done.
 */

const API = "http://localhost:8000";
const OWNER = randomBytes(24).toString("hex");
const STRANGER = randomBytes(24).toString("hex");
const DESTINATION = "https://example.com/flights?from=LHR";
const BACKUP = "https://example.com/other-dates";

// Slugs stay reserved after deleting, so each run needs names of its own.
const run = randomBytes(3).toString("hex");
/** The parts of a response that the checks below look at. */
interface Reply {
  link: { slug: string; destinationUrl: string; clickCount: number };
  error: { suggestions: string[] };
}

const created: string[] = [];
let failures = 0;

async function check(name: string, test: () => Promise<boolean>): Promise<void> {
  let passed = false;
  let reason = "";
  try {
    passed = await test();
  } catch (err) {
    reason = ` (${err instanceof Error ? err.message : err})`;
  }
  if (!passed) failures++;
  console.log(`${passed ? "✓" : "✗"} ${name}${reason}`);
}

async function api(method: string, path = "", body?: object, owner = OWNER) {
  const response = await fetch(`${API}/api/links${path}`, {
    method,
    headers: { "Content-Type": "application/json", "X-Owner-Token": owner },
    body: body && JSON.stringify(body),
  });
  // Deleting sends back nothing at all, so there is nothing to read then.
  const data = (response.status === 204 ? {} : await response.json()) as Reply;
  return { status: response.status, data };
}

async function create(body: object) {
  const result = await api("POST", "", { destinationUrl: DESTINATION, ...body });
  if (result.status === 201) created.push(result.data.link.slug);
  return result;
}

/** Opens a short link without following it, so we can see where it points. */
async function visit(slug: string) {
  const response = await fetch(`${API}/${slug}`, { redirect: "manual" });
  return { status: response.status, goesTo: response.headers.get("location") };
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Inside Docker the web app is on another machine called "frontend". */
async function webAppUrl(): Promise<string> {
  const host = await lookup("frontend").then(
    ({ address }) => address,
    () => "localhost",
  );
  return `http://${host}:3000`;
}

async function main() {
  console.log("Checking the running app...\n");

  await check("The server and the database are up", async () => {
    return (await fetch(`${API}/health`)).ok;
  });

  await check("The web app opens", async () => {
    const response = await fetch(await webAppUrl());
    return response.ok && (await response.text()).includes("URL Shortener");
  });

  await check("A long link gets an 8-character short link that works", async () => {
    const { data } = await create({});
    const { status, goesTo } = await visit(data.link.slug);
    return data.link.slug.length === 8 && status === 302 && goesTo === DESTINATION;
  });

  await check("A friendly ending looks like cosy-lisbon-427", async () => {
    const { data } = await create({ slugStyle: "friendly" });
    return /^[a-z]+-[a-z]+-\d{3}$/.test(data.link.slug);
  });

  await check("Campaign tags are added to the destination", async () => {
    const { data } = await create({ utm: { source: "newsletter" } });
    return data.link.destinationUrl.endsWith("&utm_source=newsletter");
  });

  await check("A taken name is refused, with free ones to pick from", async () => {
    await create({ slug: `taken-${run}` });
    const { status, data } = await create({ slug: `taken-${run}` });
    return status === 409 && data.error.suggestions.length > 0;
  });

  await check("A bad link is refused", async () => {
    return (await create({ destinationUrl: "javascript:alert(1)" })).status === 400;
  });

  await check("2 seats let in 2 people, and the third is turned away", async () => {
    await create({ slug: `seats-${run}`, maxClicks: 2 });
    const statuses = [];
    for (let i = 0; i < 3; i++) statuses.push((await visit(`seats-${run}`)).status);
    return statuses.join() === "302,302,410";
  });

  await check("Late visitors go to the backup page if there is one", async () => {
    await create({ slug: `backup-${run}`, maxClicks: 1, fallbackUrl: BACKUP });
    await visit(`backup-${run}`);
    return (await visit(`backup-${run}`)).goesTo === BACKUP;
  });

  await check("A link stops working when it expires", async () => {
    const expiresAt = new Date(Date.now() + 1500).toISOString();
    await create({ slug: `expires-${run}`, expiresAt });
    const before = await visit(`expires-${run}`);
    await wait(1700);
    const after = await visit(`expires-${run}`);
    return before.status === 302 && after.status === 410;
  });

  await check("A click shows up live and in the stats", async () => {
    const slug = `clicks-${run}`;
    await create({ slug });

    const hangUp = new AbortController();
    const live = await fetch(`${API}/api/links/${slug}/live`, {
      headers: { "X-Owner-Token": OWNER },
      signal: AbortSignal.any([hangUp.signal, AbortSignal.timeout(5000)]),
    });
    await visit(slug);
    let received = "";
    for await (const chunk of live.body!) {
      received += Buffer.from(chunk).toString();
      if (received.includes("event: click")) break;
    }
    hangUp.abort();

    // Clicks are saved about once a second, so give it a moment.
    await wait(2000);
    return (await api("GET", `/${slug}`)).data.link.clickCount === 1;
  });

  await check("An edited link goes to the new address right away", async () => {
    await create({ slug: `edit-${run}` });
    await visit(`edit-${run}`);
    await api("PATCH", `/edit-${run}`, { destinationUrl: BACKUP });
    return (await visit(`edit-${run}`)).goesTo === BACKUP;
  });

  await check("Nobody else can see, change or delete your link", async () => {
    await create({ slug: `mine-${run}` });
    const attempts = await Promise.all([
      api("GET", `/mine-${run}`, undefined, STRANGER),
      api("PATCH", `/mine-${run}`, { expiresAt: null }, STRANGER),
      api("DELETE", `/mine-${run}`, undefined, STRANGER),
    ]);
    return attempts.every(({ status }) => status === 404);
  });

  await check("Deleted links stop working", async () => {
    for (const slug of created) await api("DELETE", `/${slug}`);
    const visits = await Promise.all(created.map(visit));
    return created.length > 0 && visits.every(({ status }) => status === 404);
  });

  console.log(failures === 0 ? "\nEverything works." : `\n${failures} of the checks failed.`);
  process.exit(failures === 0 ? 0 : 1);
}

void main();
