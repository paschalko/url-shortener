import { EventEmitter } from "events";

/** What someone watching a link gets to see about each click. */
export interface LiveClick {
  clickedAt: Date;
  referrerHost: string | null;
}

/**
 * Passes clicks to anyone who is watching a link at this moment.
 *
 * It works like a radio station with one channel per link. If nobody is tuned
 * in, the message goes nowhere, and that's fine, because the click is saved to
 * the database separately.
 *
 * This only reaches people connected to this same server. If we ever ran more
 * than one, they would need something shared to pass messages between them, and
 * Postgres LISTEN/NOTIFY would be the natural first choice.
 */
export class LiveClicks {
  private readonly channels = new EventEmitter();

  constructor() {
    // Node warns when more than ten people listen to one event, since that is
    // often a leak. Here it just means a popular link, so we turn that off.
    this.channels.setMaxListeners(0);
  }

  publish(linkId: string, click: LiveClick): void {
    this.channels.emit(linkId, click);
  }

  /** Starts watching a link. Call the function it returns to stop. */
  watch(linkId: string, onClick: (click: LiveClick) => void): () => void {
    this.channels.on(linkId, onClick);
    return () => this.channels.off(linkId, onClick);
  }
}
