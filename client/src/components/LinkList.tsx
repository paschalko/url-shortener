import { useEffect, useState } from "react";
import { Link } from "react-router";
import { listLinks, toApiError, type ShortLink } from "../lib/api";
import { linkStatus, type LinkStatus } from "../lib/link-status";
import { splitShortUrl, withoutScheme } from "../lib/url";
import CopyButton from "./CopyButton";

const SEARCH_DELAY_MS = 250;

const STATUS: Record<LinkStatus, { label: string; colour: string }> = {
  open: { label: "Boarding", colour: "text-good" },
  lastSeats: { label: "Last seats", colour: "text-warn" },
  full: { label: "Fully booked", colour: "text-soft" },
  expired: { label: "Departed", colour: "text-soft" },
};

interface Props {
  /** The link that was just made. Its numbers are live, so they win over ours. */
  latest: ShortLink | null;
}

export default function LinkList({ latest }: Props) {
  const latestSlug = latest?.slug;
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [focusCount, setFocusCount] = useState(0);
  const [result, setResult] = useState<Awaited<ReturnType<typeof listLinks>> | null>(null);
  const [error, setError] = useState("");

  // When you open a short link in another tab and come back, you expect to see
  // that click. So we fetch the list again each time the page gets your attention.
  useEffect(() => {
    const onFocus = () => setFocusCount((count) => count + 1);
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, []);

  useEffect(() => {
    // Answers can come back in a different order than we asked for them. This
    // flag makes sure an old answer never replaces a newer one.
    let outdated = false;

    // While someone is typing, wait for a short pause before searching.
    const timer = setTimeout(
      async () => {
        try {
          const next = await listLinks(search, page);
          if (outdated) return;
          setResult(next);
          setError("");
        } catch (err) {
          if (!outdated) setError(toApiError(err).message);
        }
      },
      search ? SEARCH_DELAY_MS : 0,
    );
    return () => {
      outdated = true;
      clearTimeout(timer);
    };
  }, [search, page, latestSlug, focusCount]);

  const pageCount = result ? Math.max(1, Math.ceil(result.total / result.pageSize)) : 1;
  const hasNoLinks = result?.total === 0 && !search;

  return (
    <section id="your-links" aria-labelledby="your-links-title" className="relative z-20 min-h-[80vh] rounded-t-[40px] bg-white py-20 lg:py-28">
      <div className="page">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-6">
          <div>
            <h2 id="your-links-title" className="text-[clamp(2.4rem,4.4vw,4rem)]">
              Your links
            </h2>
            <p className="mt-4 text-soft">Only this browser can see and change them.</p>
          </div>
          {!hasNoLinks && (
            <input
              type="search"
              aria-label="Search your links"
              placeholder="Search"
              className="input sm:w-72"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
          )}
        </div>

        {error && (
          <p role="alert" className="mb-4 text-danger">
            {error}
          </p>
        )}
        {result?.total === 0 && (
          <p className="border-t border-line py-10 text-2xl text-soft">
            {search ? `Nothing matches "${search}".` : "No departures yet. Shorten a link and it shows up here."}
          </p>
        )}
        {result && result.links.length > 0 && (
          <ul className="border-t border-line">
            {result.links.map((link) => (
              <LinkRow key={link.slug} link={link.slug === latestSlug && latest ? latest : link} />
            ))}
          </ul>
        )}

        {pageCount > 1 && (
          <nav aria-label="Pages" className="mt-8 flex items-center gap-5">
            <button className="button-secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>
              Previous
            </button>
            <span className="tabular-nums">
              Page {page} of {pageCount}
            </span>
            <button className="button-secondary" disabled={page >= pageCount} onClick={() => setPage(page + 1)}>
              Next
            </button>
          </nav>
        )}
      </div>
    </section>
  );
}

function LinkRow({ link }: { link: ShortLink }) {
  const { label, colour } = STATUS[linkStatus(link)];
  return (
    <li className="grid grid-cols-[auto_1fr_auto] items-center gap-x-6 gap-y-3 border-b border-line py-6 md:grid-cols-[1fr_9rem_9rem_auto] md:gap-x-8">
      <div className="col-span-3 min-w-0 md:col-span-1">
        <Link
          to={`/links/${link.slug}`}
          className="block w-fit max-w-full break-words text-2xl font-semibold tracking-[-0.025em] hover:underline"
        >
          {splitShortUrl(link.shortUrl).ending}
        </Link>
        <p className="truncate text-soft">{withoutScheme(link.destinationUrl)}</p>
      </div>
      <p className={`font-semibold ${colour}`}>{label}</p>
      <p className="tabular-nums">
        {link.clickCount.toLocaleString()} {link.clickCount === 1 ? "click" : "clicks"}
      </p>
      <CopyButton text={link.shortUrl} className="button-secondary w-fit min-w-[8.5rem]" />
    </li>
  );
}
