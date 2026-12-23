const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

export const formatDateTime = (iso: string) => dateTime.format(new Date(iso));

export const isPast = (iso: string | null) => iso !== null && new Date(iso) <= new Date();

/** Formats a date for <input type="datetime-local">, in the visitor's time zone. */
export function toLocalInput(date: Date): string {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

/** The reverse: a local input value as an ISO timestamp, or null when empty. */
export const fromLocalInput = (value: string) => (value ? new Date(value).toISOString() : null);
