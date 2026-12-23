import { createHash } from "crypto";
import { Router, type Request } from "express";
import { rateLimit } from "express-rate-limit";
import { config } from "../config";
import { ApiError } from "../errors";
import { createLinkSchema, listLinksSchema, updateLinkSchema } from "./schemas";
import * as service from "./service";
import { normalizeSlug } from "./slug";

/**
 * The API behind the web app. Each route does three things: find out who is
 * asking, check what they sent, and hand it over to the service.
 */
export const linksRouter = Router();

const OWNER_TOKEN = /^[A-Za-z0-9_-]{32,128}$/;

/** Sent on quiet live connections, so nothing in between closes them. */
const KEEP_ALIVE_MS = 25_000;

/**
 * Nobody has to sign up to use this. Instead, each browser makes up a long
 * random token the first time and sends it with every request. That token works
 * like a key: whoever holds it can see and change the links made with it.
 */
function ownerOf(req: Request): string {
  const token = req.get("x-owner-token") ?? "";
  if (!OWNER_TOKEN.test(token)) {
    throw new ApiError(
      401,
      "OWNER_TOKEN_REQUIRED",
      "Send an X-Owner-Token header: 32 to 128 letters, numbers, hyphens or underscores.",
    );
  }
  return createHash("sha256").update(token).digest("hex");
}

// Since anyone can create links without an account, this stops a script from
// creating thousands of them. Following links is never limited.
const createLimiter = rateLimit({
  windowMs: 60_000,
  limit: config.createLimitPerMinute,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, _res, next) => {
    next(
      new ApiError(
        429,
        "RATE_LIMITED",
        "You are creating links too quickly. Wait a minute and try again.",
      ),
    );
  },
});

linksRouter.post("/", createLimiter, async (req, res) => {
  const link = await service.createLink(ownerOf(req), createLinkSchema.parse(req.body));
  res.status(201).json({ link });
});

linksRouter.get("/", async (req, res) => {
  res.json(await service.listLinks(ownerOf(req), listLinksSchema.parse(req.query)));
});

linksRouter.get("/:slug", async (req, res) => {
  const link = await service.getLink(ownerOf(req), normalizeSlug(req.params.slug));
  res.json({ link });
});

linksRouter.get("/:slug/stats", async (req, res) => {
  const stats = await service.getStats(ownerOf(req), normalizeSlug(req.params.slug));
  res.json({ stats });
});

/**
 * Keeps the connection open and sends a message each time someone clicks.
 *
 * This uses server-sent events, which is ordinary HTTP with a response that
 * never ends. WebSockets would work too, but they are made for conversations in
 * both directions, and here only the server has something to say.
 */
linksRouter.get("/:slug/live", async (req, res) => {
  const stopWatching = await service.watchClicks(
    ownerOf(req),
    normalizeSlug(req.params.slug),
    (click) => res.write(`event: click\ndata: ${JSON.stringify(click)}\n\n`),
  );

  // Lines that start with a colon are comments, and the browser ignores them.
  const keepAlive = setInterval(() => res.write(": still here\n\n"), KEEP_ALIVE_MS);

  // When the visitor closes the tab, clean up. Forgetting this would leave a
  // timer and a listener behind for every page anyone ever opened.
  const cleanUp = () => {
    clearInterval(keepAlive);
    stopWatching();
  };
  res.on("close", cleanUp);

  // They may have left while we were still checking that the link is theirs. The
  // "close" event has already been and gone in that case, so clean up right now.
  if (res.closed) return cleanUp();

  res.set({ "Content-Type": "text/event-stream", "Cache-Control": "no-cache" });
  res.write(": connected\n\n");
});

linksRouter.patch("/:slug", async (req, res) => {
  const link = await service.updateLink(
    ownerOf(req),
    normalizeSlug(req.params.slug),
    updateLinkSchema.parse(req.body),
  );
  res.json({ link });
});

linksRouter.delete("/:slug", async (req, res) => {
  await service.deleteLink(ownerOf(req), normalizeSlug(req.params.slug));
  res.status(204).end();
});
