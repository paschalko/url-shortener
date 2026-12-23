import { useState } from "react";
import { Link } from "react-router";
import LinkList from "../components/LinkList";
import ShortenForm from "../components/ShortenForm";
import ShortLinkPass from "../components/ShortLinkPass";
import type { ShortLink } from "../lib/api";

export default function HomePage() {
  const [latest, setLatest] = useState<ShortLink | null>(null);

  return (
    <div className="space-y-8">
      <h1 className="text-4xl font-semibold sm:text-5xl">Shorten a link</h1>
      <ShortenForm onCreated={setLatest} />
      <div role="status">
        {latest && (
          <ShortLinkPass link={latest}>
            <Link to={`/links/${latest.slug}`} className="button border border-ink hover:bg-sign-dark">
              Stats and settings
            </Link>
          </ShortLinkPass>
        )}
      </div>
      <LinkList latest={latest} />
    </div>
  );
}
