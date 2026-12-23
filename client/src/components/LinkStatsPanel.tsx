import type { LinkStats } from "../lib/api";

const formatDay = (date: string) =>
  new Date(date).toLocaleDateString(undefined, { day: "numeric", month: "short", timeZone: "UTC" });

interface Props {
  stats: LinkStats;
  total: number;
}

export default function LinkStatsPanel({ stats: { daily, referrers }, total }: Props) {
  if (total === 0) {
    return <p className="panel text-muted">No clicks yet. They show up here a second or two after someone follows the link.</p>;
  }

  const busiest = Math.max(1, ...daily.map((day) => day.clicks));
  const recent = daily.reduce((sum, day) => sum + day.clicks, 0);
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <figure className="panel md:col-span-2">
        <figcaption className="font-medium">
          Last {daily.length} days: {recent} {recent === 1 ? "click" : "clicks"}
        </figcaption>
        <div
          role="img"
          aria-label={`Clicks per day. The busiest day had ${busiest}.`}
          className="mt-5 flex h-40 items-end gap-0.5 border-b border-ink"
        >
          {daily.map(({ date, clicks }) => (
            <div key={date} title={`${formatDay(date)}: ${clicks}`} className="flex h-full flex-1 items-end hover:bg-page">
              <div className="w-full rounded-t-sm bg-ink" style={{ height: `${(clicks / busiest) * 100}%` }} />
            </div>
          ))}
        </div>
        <div className="mt-2 flex justify-between text-base text-muted">
          <span>{formatDay(daily[0].date)}</span>
          <span>Today (UTC)</span>
        </div>
      </figure>
      <div className="panel">
        <h3 className="font-medium">Where clicks come from</h3>
        <ul className="mt-4 space-y-2">
          {referrers.map(({ host, clicks }) => (
            <li key={host ?? "direct"} className="flex justify-between gap-4">
              <span className="truncate">{host ?? "Direct or unknown"}</span>
              <span className="tabular-nums">{clicks}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
