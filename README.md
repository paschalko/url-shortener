# URL Shortener

Turn a long link into a short one, decide who gets in and for how long, and watch people arrive.

![Making a link with two seats, and watching them run out](docs/demo.webp)

[Watch the 35-second demo](docs/demo.mp4) (no sound, with captions)

| Your new link | Clicks as they happen |
| --- | --- |
| ![The home page with a boarding pass in front of an aeroplane window](docs/home.jpg) | ![A link's page with its live click count](docs/link-page.jpg) |

## Run it

You need Docker with Docker Compose. Nothing else.

```bash
docker compose up --build
```

| What | Where |
| --- | --- |
| Web app | http://localhost:3000 |
| API and short links | http://localhost:8000 |

The settings are in the root `.env`. It's committed on purpose: it only has local defaults, and the app starts on a fresh clone without copying files around.

pgAdmin and MailHog came with the template. The app doesn't need them, so they only start if you ask:

```bash
docker compose --profile tools up
```

### Run the tests

With the app running:

```bash
docker compose exec backend npm test
docker compose exec frontend npm test
docker compose exec backend npm run test:smoke
```

The last one checks the app that is running, from creating a link to watching it expire, and cleans up after itself.

The backend tests use a real Postgres, in a separate `rff_test` database, so they never touch your links.

## What it does

**From the brief**

- Shortens any http or https URL to an 8-character link
- Optional expiry date and time
- Optional custom ending, and UTM tags on the destination
- Copy with one click
- A list of your links, with search, editing and deleting

**What I added**

- **Limited seats.** Let in the first 50 people, for example, and nobody after that.
- **A page for late visitors.** When a link expires or fills up, people can go to a page you choose instead of a dead end.
- **Friendly endings.** `cosy-lisbon-427` is easier to read out than `x7kq2m9p`. If the ending you want is taken, you get a few that are free.
- **Live clicks.** Keep a link's page open next to another window, follow the link there, and watch the number move.
- **Shareable boarding pass.** Saves the link and its QR code as a picture.
- **Stats.** Clicks per day and the sites people came from.

## How a redirect works

Redirects happen far more often than anything else, so they do as little work as possible.

```
GET /cosy-lisbon-427
  1. Look in memory. Popular links are found here and skip the database.
  2. Not there? Ask Postgres, then remember the answer.
  3. Check the expiry date. If the link has limited seats, take one.
  4. Send the visitor on with a 302.
  5. Save the click a moment later, together with others.
```

In a quick local test with 50 connections, the cache made redirects about three times faster: roughly 15,700 per second instead of 5,000.

- **Least recently used links are dropped first**, so the cache fills up with the links people actually click.
- **One query per link at a time.** If a thousand people open a new link at once, they share a single database query.
- **Edits show up right away.** Changing or deleting a link removes it from the cache.
- **Clicks are saved in batches**, about once a second, so visitors never wait for statistics.

## Decisions and trade-offs

**302, not 301.** Browsers remember a 301. Expiry, edits and click counts would all stop working for anyone who had opened the link before.

**Memory, not Redis.** With one server this is faster and there is less to run. With several servers, an edit could take up to 60 seconds to reach the others (`CACHE_TTL_SECONDS`). That's the point where I'd switch to Redis.

**Limited links always ask the database.** Two people can go for the last seat at the same moment. A single `UPDATE ... WHERE used < max` settles that correctly, and it's worth the extra query.

**No accounts.** Each browser makes up a random token and sends it with every request. The server only stores a hash of it. It means no sign-up, but clearing your browser data means losing access to your links.

**Deleted links stay reserved.** Otherwise someone could claim an old link and send its visitors somewhere else.

**A crash can lose about a second of clicks.** That's the price of saving them in batches. A normal shutdown saves everything first.

**Express 5 instead of 4.** It handles errors in async routes by itself, and the template already used the types for version 5.

## API

Every request needs an `X-Owner-Token` header: 32 to 128 letters, numbers, hyphens or underscores, which you make up yourself.

```bash
curl http://localhost:8000/api/links \
  -H "Content-Type: application/json" \
  -H "X-Owner-Token: replace-me-with-32-random-characters" \
  -d '{"destinationUrl": "https://example.com", "slugStyle": "friendly", "maxClicks": 50}'
```

| Method and path | What it does |
| --- | --- |
| `POST /api/links` | Create a link |
| `GET /api/links?search=&page=&pageSize=` | List your links |
| `GET /api/links/:slug` | Get one link |
| `GET /api/links/:slug/stats` | Clicks per day and top referrers |
| `GET /api/links/:slug/live` | Clicks as they happen (server-sent events) |
| `PATCH /api/links/:slug` | Change `destinationUrl`, `expiresAt` or `fallbackUrl` |
| `DELETE /api/links/:slug` | Delete a link |
| `GET /:slug` | Follow a short link |

Fields for creating a link. Only `destinationUrl` is required.

| Field | Notes |
| --- | --- |
| `destinationUrl` | http or https, up to 2,048 characters |
| `slug` | Your own ending, 3 to 32 characters |
| `slugStyle` | `random` (default) or `friendly` |
| `expiresAt` | ISO date and time with a time zone, in the future |
| `maxClicks` | How many visitors to let in |
| `fallbackUrl` | Where late visitors go |
| `utm` | `source`, `medium` and `campaign` |

Errors always look the same, and `fields` says which input to fix:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "...", "fields": { "slug": "..." } } }
```

## Where things are

```
server/src/
  links/
    redirect-route.ts   What happens when someone opens a short link
    redirect-cache.ts   Remembers popular links
    click-recorder.ts   Saves clicks in batches
    live-clicks.ts      Passes clicks on to people who are watching
    api-routes.ts       The API
    service.ts          The rules
    repository.ts       All the SQL
    schemas.ts          What the API accepts
  db/migrations/        The tables
client/src/
  pages/                Home, and the page for one link
  components/           The form, the pass, the window, the list
  lib/                  API calls, live clicks, the sky, the pass picture
```

## What I'd do next

- Accounts, so your links follow you to another device
- Redis and Postgres `LISTEN/NOTIFY`, to run more than one server
- Checking destinations against a list of known phishing sites
- A daily summary of clicks, once counting every row gets slow
- Custom domains
