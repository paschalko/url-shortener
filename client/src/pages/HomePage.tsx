import { useEffect, useState } from "react";
import { Link } from "react-router";
import CabinWindow from "../components/CabinWindow";
import LinkList from "../components/LinkList";
import ShortenForm from "../components/ShortenForm";
import ShortLinkPass from "../components/ShortLinkPass";
import { getLink, type ShortLink } from "../lib/api";
import { countClick } from "../lib/link-status";
import { watchClicks } from "../lib/live-clicks";

export default function HomePage() {
  const [latest, setLatest] = useState<ShortLink | null>(null);
  const latestSlug = latest?.slug;

  // Keep the pass honest. When someone uses the link you just made, the seats on
  // it go down right away instead of staying at the number you started with.
  useEffect(() => {
    if (!latestSlug) return;
    return watchClicks(latestSlug, {
      onClick: () => setLatest((link) => link && countClick(link)),
      onReconnect: async () => {
        const fresh = await getLink(latestSlug).catch(() => null);
        // By now they may have made another link, and we shouldn't replace that.
        if (fresh) setLatest((link) => (link?.slug === fresh.slug ? fresh : link));
      },
    });
  }, [latestSlug]);

  return (
    <>
      <section className="page grid gap-x-20 gap-y-14 overflow-x-clip pb-20 pt-6 lg:min-h-[calc(100svh-5rem)] lg:grid-cols-[1.08fr_0.92fr]">
        <div className="min-w-0 self-center">
          <h1 className="text-[clamp(3rem,6.4vw,6.4rem)] leading-[0.96]">
            Long links, now <span className="whitespace-nowrap">short-haul.</span>
          </h1>
          <p className="mb-9 mt-6 max-w-[29em] text-[clamp(1.2rem,1.5vw,1.45rem)] text-soft">
            Paste a link and get a short one you can time, limit and watch as people arrive.
          </p>
          <ShortenForm onCreated={setLatest} />
        </div>

        {/* On a wide screen the window stays in view while the options are open,
            and the pass lies across the bottom of it. On a phone the pass simply
            follows the window, tucked up a little so the two still overlap. */}
        <div className="relative w-full max-w-[380px] justify-self-center lg:sticky lg:top-6 lg:h-[min(76vh,690px)] lg:w-auto lg:max-w-none lg:self-start">
          <div className="lg:h-full [&>.window]:lg:h-full">
            <CabinWindow shadeOpen={latest !== null} />
          </div>
          <div
            role="status"
            className="relative z-10 lg:absolute lg:-bottom-10 lg:right-[-13%] lg:w-[min(36rem,43vw)]"
          >
            {latest && (
              // The key makes the pass arrive again for every new link.
              <div key={latest.slug} className="pass-arrives -mt-48 lg:mt-0">
                <div className="lg:-rotate-3">
                  <ShortLinkPass link={latest}>
                    <Link to={`/links/${latest.slug}`} className="button-secondary">
                      Watch it live
                    </Link>
                  </ShortLinkPass>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      <LinkList latest={latest} />
    </>
  );
}
