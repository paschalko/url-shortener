/**
 * The server only ever deals with exact moments in time. Turning those into
 * something people can read, in their own time zone, happens here.
 */

// Leaving out the language means it follows the visitor's browser, so everyone
// sees the date written the way they are used to.
const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

export const formatDateTime = (iso: string) => dateTime.format(new Date(iso));

/** No date means that it never ends, so that is never in the past. */
export const isPast = (iso: string | null) => iso !== null && new Date(iso) <= new Date();

/** Formats a date for <input type="datetime-local">, in the visitor's time zone. */
export function toLocalInput(date: Date): string {
  // toISOString always answers in UTC. Moving the clock by the difference first
  // makes the text that comes out read as local time.
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

/** The reverse: a local input value as an ISO timestamp, or null when empty. */
export const fromLocalInput = (value: string) => (value ? new Date(value).toISOString() : null);
