import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import EditLinkForm from "../components/EditLinkForm";
import LinkStatsPanel from "../components/LinkStatsPanel";
import PaperPlane from "../components/PaperPlane";
import ShortLinkPass from "../components/ShortLinkPass";
import Sky from "../components/Sky";
import {
  deleteLink,
  getLink,
  getStats,
  toApiError,
  type ApiError,
  type LinkStats,
  type ShortLink,
} from "../lib/api";
import { countClick } from "../lib/link-status";
import { watchClicks, type LiveClick } from "../lib/live-clicks";
import NotFoundPage from "./NotFoundPage";

/** Everything about one link: its pass, its numbers, and clicks as they happen. */
export default function LinkPage() {
  const { slug = "" } = useParams();
  const navigate = useNavigate();
  const [link, setLink] = useState<ShortLink | null>(null);
  const [stats, setStats] = useState<LinkStats | null>(null);
  const [live, setLive] = useState(false);
  const [planes, setPlanes] = useState(0);
  const [mode, setMode] = useState<"view" | "edit" | "confirmDelete">("view");
  const [error, setError] = useState<ApiError | null>(null);

  const load = useCallback(async () => {
    try {
      const [nextLink, nextStats] = await Promise.all([getLink(slug), getStats(slug)]);
      setLink(nextLink);
      setStats(nextStats);
      setError(null);
    } catch (err) {
      setError(toApiError(err));
    }
  }, [slug]);

  useEffect(() => {
    void load();
    return watchClicks(slug, {
      onConnect: () => setLive(true),
      onDisconnect: () => setLive(false),
      onReconnect: () => void load(),
      onClick: (click) => {
        setLink((current) => current && countClick(current));
        setStats((current) => current && addToStats(current, click));
        setPlanes((count) => count + 1);
      },
    });
  }, [slug, load]);

  async function remove() {
    try {
      await deleteLink(slug);
      navigate("/");
    } catch (err) {
      setError(toApiError(err));
    }
  }

  if (error?.status === 404) {
    return (
      <NotFoundPage title="Link not found" detail="It may have been deleted, or made in another browser." />
    );
  }

  return (
    <div className="page pb-28 pt-6">
      {error && (
        <p role="alert" className="mb-6 text-danger">
          {error.message}
        </p>
      )}
      {/* A new key means a new plane, so every click gets its own flight. */}
      {planes > 0 && <PaperPlane key={planes} />}

      {link && stats && (
        <>
          {/* The same sky as in the window, mirrored so that the sun is behind the
              pass. The blue tint on the left keeps the white number readable. */}
          <div className="relative isolate overflow-hidden rounded-[36px] bg-sky">
            <Sky className="absolute inset-0 -z-10 -scale-x-100" />
            <div className="absolute inset-0 -z-10 bg-gradient-to-b from-[#0f3a7d]/85 via-[#0f3a7d]/75 to-transparent lg:bg-gradient-to-r lg:via-35% lg:to-[58%]" />

            <div className="grid items-center gap-x-16 gap-y-10 p-5 sm:p-10 lg:min-h-[60vh] lg:grid-cols-[1fr_1.15fr] lg:p-14">
              <div className="px-2 pt-4 text-white sm:px-0 lg:pt-0">
                {/* The pass next to it already shows the name in large letters. */}
                <h1 className="sr-only">{link.slug}</h1>
                <p aria-live="polite" className="font-semibold leading-[0.9] tracking-[-0.055em]">
                  <span className="block text-[clamp(6rem,15vw,14rem)] tabular-nums">
                    {link.clickCount.toLocaleString()}
                  </span>
                  <span className="mt-4 block text-3xl tracking-[-0.03em]">
                    {link.clickCount === 1 ? "click" : "clicks"}
                  </span>
                </p>
                <p className="mt-5 max-w-[22em]">
                  {live
                    ? "You're watching live. Open the link in another tab, then come back and see."
                    : "Connecting to live clicks…"}
                </p>
              </div>
              <div className="min-w-0">
                <ShortLinkPass link={link} />
              </div>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-start justify-between gap-x-16 gap-y-6 px-2 sm:px-10 lg:px-14">
            <dl className="flex min-w-0 flex-wrap gap-x-16 gap-y-4">
              <Address label="Goes to" url={link.destinationUrl} />
              {link.fallbackUrl && <Address label="Late visitors go to" url={link.fallbackUrl} />}
            </dl>
            <div className="flex gap-7">
              <button className="text-link" onClick={() => setMode("edit")}>
                Edit link
              </button>
              <button className="text-link" onClick={() => setMode("confirmDelete")}>
                Delete link
              </button>
            </div>
          </div>

          {mode === "edit" && (
            <div className="my-10">
              <EditLinkForm
                link={link}
                onCancel={() => setMode("view")}
                onSaved={(saved) => {
                  setLink(saved);
                  setMode("view");
                }}
              />
            </div>
          )}
          {mode === "confirmDelete" && (
            <div role="alert" className="my-10 max-w-[620px] space-y-5 rounded-[28px] bg-white p-7">
              <p>
                Delete this link? It stops working right away for everyone who has it. You can't undo this.
              </p>
              <div className="flex gap-3">
                <button className="button-danger" onClick={remove}>
                  Delete link
                </button>
                <button className="button-secondary" onClick={() => setMode("view")}>
                  Keep it
                </button>
              </div>
            </div>
          )}

          <div className="mt-10 rounded-[36px] bg-white p-6 sm:p-10 lg:p-14">
            <LinkStatsPanel stats={stats} />
          </div>
          <p className="mt-10">
            <Link to="/" className="text-link">
              Shorten another link
            </Link>
          </p>
        </>
      )}
    </div>
  );
}

function Address({ label, url }: { label: string; url: string }) {
  return (
    <div>
      <dt className="text-soft">{label}</dt>
      <dd className="break-all">{url}</dd>
    </div>
  );
}

/** Adds a new click to the chart and the list of sites, without asking the server. */
function addToStats(stats: LinkStats, click: LiveClick): LinkStats {
  const day = click.clickedAt.slice(0, 10);
  const isKnownSite = stats.referrers.some(({ host }) => host === click.referrerHost);
  const referrers = isKnownSite
    ? stats.referrers
    : [...stats.referrers, { host: click.referrerHost, clicks: 0 }];

  return {
    daily: stats.daily.map((entry) =>
      entry.date === day ? { ...entry, clicks: entry.clicks + 1 } : entry,
    ),
    referrers: referrers.map((entry) =>
      entry.host === click.referrerHost ? { ...entry, clicks: entry.clicks + 1 } : entry,
    ),
  };
}
