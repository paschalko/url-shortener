import { useEffect, useState } from "react";
import { Link } from "react-router";
import { listLinks, toApiError, type ShortLink } from "../lib/api";
import { describeSeats, linkStatus } from "../lib/link-status";
import { withoutScheme } from "../lib/url";
import CopyButton from "./CopyButton";

const SEARCH_DELAY_MS = 250;

interface Props {
  /** The newest link, so that creating one refreshes the list. */
  latest: ShortLink | null;
}

export default function LinkList({ latest }: Props) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [focusCount, setFocusCount] = useState(0);
  const [result, setResult] = useState<Awaited<ReturnType<typeof listLinks>> | null>(null);
  const [error, setError] = useState("");

  // Coming back from a tab where a short link was opened should update the counts.
  useEffect(() => {
    const onFocus = () => setFocusCount((count) => count + 1);
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, []);

  useEffect(() => {
    let ignore = false;
    const timer = setTimeout(
      () =>
        listLinks(search, page)
          .then((next) => {
            if (ignore) return;
            setResult(next);
            setError("");
          })
          .catch((err) => !ignore && setError(toApiError(err).message)),
      search ? SEARCH_DELAY_MS : 0,
    );
    return () => {
      ignore = true;
      clearTimeout(timer);
    };
  }, [search, page, latest, focusCount]);

  const pageCount = result ? Math.max(1, Math.ceil(result.total / result.pageSize)) : 1;
  const hasNoLinks = result?.total === 0 && !search;

  return (
    <section aria-labelledby="your-links">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="your-links" className="text-2xl font-semibold">
            Your links
          </h2>
          <p className="text-muted">Only this browser can see and edit them.</p>
        </div>
        {!hasNoLinks && (
          <input
            type="search"
            aria-label="Search your links"
            placeholder="Search"
            className="input sm:w-64"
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
        <p className="panel text-muted">
          {search ? `No links match "${search}".` : "Links you shorten will show up here."}
        </p>
      )}
      {result && result.links.length > 0 && (
        <ul className="divide-y divide-line rounded-lg bg-white">
          {result.links.map((link) => (
            <LinkItem key={link.slug} link={link} />
          ))}
        </ul>
      )}

      {pageCount > 1 && (
        <nav aria-label="Pages" className="mt-4 flex items-center gap-4">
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
    </section>
  );
}

function LinkItem({ link }: { link: ShortLink }) {
  return (
    <li className="flex items-center gap-4 p-4 sm:px-6">
      <div className="min-w-0 flex-1">
        <Link to={`/links/${link.slug}`} className="break-all font-mono font-bold hover:underline">
          {withoutScheme(link.shortUrl)}
        </Link>
        <p className="truncate text-base text-muted">{withoutScheme(link.destinationUrl)}</p>
        <p className="text-base tabular-nums text-muted">
          {link.clickCount} {link.clickCount === 1 ? "click" : "clicks"}
          {link.maxClicks !== null && <span className="ml-3">{describeSeats(link)}</span>}
          {linkStatus(link) !== "open" && (
            <span className="ml-3 font-medium text-danger">
              {linkStatus(link) === "expired" ? "Departed" : "Fully booked"}
            </span>
          )}
        </p>
      </div>
      <CopyButton text={link.shortUrl} />
    </li>
  );
}
