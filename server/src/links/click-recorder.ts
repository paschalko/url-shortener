import type { Click } from "./repository";

/** How often the waiting clicks are written to the database. */
const SAVE_EVERY_MS = 1000;

/** The most clicks to write in a single query. */
const BATCH_SIZE = 500;

/**
 * If the database is down for a long time, we stop collecting at this point.
 * Losing some statistics is better than running out of memory, because that
 * would take the redirects down too.
 */
const MAX_WAITING = 50_000;

/**
 * Collects clicks in memory and saves them in batches about once a second.
 *
 * The person who clicked wants to get to their page, and they shouldn't have to
 * wait while we write down that they were here. The price is that a sudden
 * crash can lose about a second of clicks. A normal shutdown loses nothing,
 * because stop() saves whatever is left.
 */
export class ClickRecorder {
  private waiting: Click[] = [];
  private currentSave: Promise<void> | null = null;
  private timer: NodeJS.Timeout | null = null;

  constructor(private readonly save: (clicks: Click[]) => Promise<void>) {}

  start(): void {
    this.timer ??= setInterval(() => void this.saveNow(), SAVE_EVERY_MS);
  }

  record(click: Click): void {
    if (this.waiting.length < MAX_WAITING) this.waiting.push(click);
  }

  /** Saves everything that is waiting. Calls that overlap share one save. */
  saveNow(): Promise<void> {
    this.currentSave ??= this.saveInBatches().finally(() => {
      this.currentSave = null;
    });
    return this.currentSave;
  }

  async stop(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;

    // Let a save that is already running finish, then save once more to catch
    // the clicks that arrived in the meantime.
    await this.currentSave;
    await this.saveNow();
  }

  private async saveInBatches(): Promise<void> {
    while (this.waiting.length > 0) {
      const batch = this.waiting.slice(0, BATCH_SIZE);
      try {
        await this.save(batch);
      } catch (err) {
        // The clicks are still in the list, so the next round tries them again.
        console.error("Could not save clicks, will try again:", err);
        return;
      }
      // Only remove clicks from the list once we know they are saved.
      this.waiting.splice(0, batch.length);
    }
  }
}
