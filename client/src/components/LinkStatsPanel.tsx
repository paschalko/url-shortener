import type { LinkStats } from "../lib/api";

// The server counts days in UTC, so we have to show them in UTC as well.
const dayFormat = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", timeZone: "UTC" });
const formatDay = (date: string) => dayFormat.format(new Date(date));

/** Clicks per day, and the sites that people came from. */
export default function LinkStatsPanel({ stats: { daily, referrers } }: { stats: LinkStats }) {
  // At least 1, so that a link without clicks doesn't make us divide by zero.
  const busiest = Math.max(1, ...daily.map((day) => day.clicks));

  return (
    <div className="grid gap-x-20 gap-y-14 lg:grid-cols-[1.6fr_1fr]">
      <figure>
        <figcaption>
          <h2 className="text-3xl">Last {daily.length} days</h2>
        </figcaption>
        <div
          role="img"
          aria-label={`Clicks per day for the last ${daily.length} days. The busiest day had ${busiest}.`}
          className="mt-8 flex h-52 items-end gap-[3px] border-b border-ink"
        >
          {daily.map(({ date, clicks }) => (
            <div key={date} title={`${formatDay(date)}: ${clicks}`} className="group flex h-full flex-1 items-end">
              <div
                className="w-full rounded-t-[4px] bg-ink transition-[height] duration-500 group-hover:bg-soft"
                style={{ height: `${(clicks / busiest) * 100}%` }}
              />
            </div>
          ))}
        </div>
        <div className="mt-3 flex justify-between text-base text-soft">
          <span>{formatDay(daily[0].date)}</span>
          <span>Most in a day: {Math.max(...daily.map((day) => day.clicks))}</span>
          <span>Today (UTC)</span>
        </div>
      </figure>

      <div>
        <h2 className="text-3xl">Where people came from</h2>
        <ul className="mt-6">
          {referrers.length === 0 && <li className="text-soft">Nobody has opened it yet.</li>}
          {referrers.map(({ host, clicks }) => (
            <li key={host ?? "direct"} className="flex justify-between gap-6 border-b border-line py-3">
              <span className="truncate">{host ?? "Direct or unknown"}</span>
              <span className="font-semibold tabular-nums">{clicks.toLocaleString()}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
