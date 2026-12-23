import type { RequestHandler, Response } from "express";
import { config } from "../config";
import { messagePage } from "./message-page";
import { claimClick, type RedirectTarget } from "./repository";
import { clickRecorder, liveClicks, redirectCache } from "./service";
import { normalizeSlug, SLUG_PATTERN } from "./slug";
import { isRealVisitor, referrerHostOf } from "./visitor";

/**
 * The heart of the app: someone opens a short link and we send them on.
 *
 * This runs far more often than anything else, so it does as little as it can.
 * For a popular link it makes no database call at all: the destination comes
 * from memory, and the click is saved a moment later in the background.
 */
export const handleRedirect: RequestHandler<{ slug: string }> = async (req, res) => {
  // Ask browsers not to remember the answer, so they come back to us each time.
  // If they skipped us, links couldn't expire, edits wouldn't show up and we
  // would miss clicks. It's also why we use a 302 below and not a 301, since a
  // 301 means "this has moved for good" and browsers hold on to it.
  res.set("Cache-Control", "no-store");

  // Don't bother looking up something that could never be a slug.
  const slug = normalizeSlug(req.params.slug);
  const target = SLUG_PATTERN.test(slug) ? await redirectCache.get(slug) : null;

  if (!target) {
    res.status(404).send(
      messagePage({
        title: "Link not found",
        detail: "Check the address for typos, or ask whoever shared it for a new one.",
      }),
    );
    return;
  }

  // We check the date on every visit, because a link can expire while it is
  // sitting in the cache.
  if (target.expiresAt && target.expiresAt.getTime() <= Date.now()) {
    sendLateVisitor(res, target, {
      title: "This one has departed",
      detail: "The link has expired. Ask whoever shared it for a new one.",
    });
    return;
  }

  const realVisitor = isRealVisitor(req);

  if (target.maxClicks !== null) {
    // Pasting a limited link into a chat makes the app open it for a preview.
    // That shouldn't use up a seat, and it shouldn't reveal the destination
    // either, so previews get a page that says what this is and nothing more.
    if (!realVisitor) {
      res.send(
        messagePage({
          title: "A link with limited seats",
          detail: "Open it in your browser to take one.",
        }),
      );
      return;
    }

    // This is the one case where we do go to the database every time. The count
    // has to be exact, and only the database can promise that when two people
    // go for the last seat at the same moment.
    const gotSeat = await claimClick(target.id);
    if (!gotSeat) {
      sendLateVisitor(res, target, {
        title: "No seats left",
        detail: "This link only let in a limited number of people, and it is full.",
      });
      return;
    }
  }

  if (realVisitor) {
    const click = { clickedAt: new Date(), referrerHost: referrerHostOf(req) };
    clickRecorder.record({ linkId: target.id, ...click });
    liveClicks.publish(target.id, click);
  }

  sendTo(res, target.destinationUrl);
};

/**
 * We set the header ourselves instead of calling res.redirect(), because that
 * encodes the address again, and ours is already in its final form.
 */
function sendTo(res: Response, url: string): void {
  res.status(302).set("Location", url).end();
}

/**
 * For people who arrive after a link has expired or filled up. If the owner
 * chose a backup page they go there, because "see other dates" is far more
 * useful than a dead end. These visits don't count as clicks.
 */
function sendLateVisitor(
  res: Response,
  target: RedirectTarget,
  message: Parameters<typeof messagePage>[0],
): void {
  if (target.fallbackUrl) return sendTo(res, target.fallbackUrl);
  res.status(410).send(messagePage(message));
}

/** Opening the bare domain takes you to the web app. */
export const handleHome: RequestHandler = (_req, res) => {
  res.redirect(config.clientUrl);
};
