import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import EditLinkForm from "../components/EditLinkForm";
import LinkStatsPanel from "../components/LinkStatsPanel";
import ShortLinkPass from "../components/ShortLinkPass";
import {
  deleteLink,
  getLink,
  getStats,
  toApiError,
  type ApiError,
  type LinkStats,
  type ShortLink,
} from "../lib/api";
import NotFoundPage from "./NotFoundPage";

export default function LinkPage() {
  const { slug = "" } = useParams();
  const navigate = useNavigate();
  const [link, setLink] = useState<ShortLink | null>(null);
  const [stats, setStats] = useState<LinkStats | null>(null);
  const [mode, setMode] = useState<"view" | "edit" | "confirmDelete">("view");
  const [error, setError] = useState<ApiError | null>(null);

  useEffect(() => {
    let ignore = false;
    Promise.all([getLink(slug), getStats(slug)])
      .then(([nextLink, nextStats]) => {
        if (ignore) return;
        setLink(nextLink);
        setStats(nextStats);
      })
      .catch((err) => !ignore && setError(toApiError(err)));
    return () => {
      ignore = true;
    };
  }, [slug]);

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
      <NotFoundPage
        title="Link not found"
        detail="It may have been deleted, or created in another browser."
      />
    );
  }

  return (
    <div className="space-y-8">
      <Link to="/" className="font-medium underline">
        Back to your links
      </Link>
      {error && (
        <p role="alert" className="text-danger">
          {error.message}
        </p>
      )}
      {link && stats && (
        <>
          <ShortLinkPass link={link}>
            <button className="button border border-ink hover:bg-sign-dark" onClick={() => setMode("edit")}>
              Edit
            </button>
            <button className="button border border-ink hover:bg-sign-dark" onClick={() => setMode("confirmDelete")}>
              Delete
            </button>
          </ShortLinkPass>

          {mode === "edit" && (
            <EditLinkForm
              link={link}
              onCancel={() => setMode("view")}
              onSaved={(saved) => {
                setLink(saved);
                setMode("view");
              }}
            />
          )}
          {mode === "confirmDelete" && (
            <div role="alert" className="panel space-y-4">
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

          <section className="space-y-4">
            <h1 className="text-2xl font-semibold">
              {link.clickCount} {link.clickCount === 1 ? "click" : "clicks"} in total
            </h1>
            <LinkStatsPanel stats={stats} total={link.clickCount} />
          </section>
        </>
      )}
    </div>
  );
}
