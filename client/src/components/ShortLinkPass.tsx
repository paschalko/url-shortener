import { QRCodeSVG } from "qrcode.react";
import { useRef, type ReactNode } from "react";
import type { ShortLink } from "../lib/api";
import { formatDateTime } from "../lib/dates";
import { describeSeats, linkStatus } from "../lib/link-status";
import { splitShortUrl } from "../lib/url";
import CopyButton from "./CopyButton";
import SharePassButton from "./SharePassButton";

interface Props {
  link: ShortLink;
  /** Extra buttons, which differ between the home page and the link page. */
  children?: ReactNode;
}

/**
 * A short link drawn as a boarding pass, with its QR code on the stub.
 *
 * On a phone the stub moves below the rest, because there isn't enough room to
 * put the two side by side.
 */
export default function ShortLinkPass({ link, children }: Props) {
  // The share button needs the QR code too, to draw it into the picture. Rather
  // than making a second one, we hand it the one that is already on the page.
  const qrCode = useRef<SVGSVGElement>(null);
  const { host, ending } = splitShortUrl(link.shortUrl);

  return (
    <section
      aria-label={`Short link ${link.slug}`}
      className="grid rounded-[22px] bg-white shadow-pass sm:grid-cols-[1fr_auto]"
    >
      <div className="min-w-0 p-6 sm:p-7">
        <a href={link.shortUrl} target="_blank" rel="noreferrer" className="group block w-fit max-w-full">
          <span className="block text-soft">{host}/</span>
          <span className="block break-words text-[clamp(1.75rem,2.7vw,2.4rem)] font-semibold leading-[1.08] tracking-[-0.035em] group-hover:underline">
            {ending}
          </span>
        </a>

        <dl className="mt-5 flex flex-wrap gap-x-5 gap-y-3 text-base leading-snug">
          {/* Only the name of the site fits here. The link's own page shows the
              full address. */}
          <Detail label="Destination" value={new URL(link.destinationUrl).hostname} />
          <Detail label="Seats" value={describeSeats(link)} />
          <Detail
            label={linkStatus(link) === "expired" ? "Closed" : "Boards until"}
            value={link.expiresAt ? formatDateTime(link.expiresAt) : "Any time"}
          />
        </dl>

        <div className="mt-6 flex flex-wrap gap-2 [&>*]:h-11 [&>*]:px-4 [&>*]:text-base">
          <CopyButton text={link.shortUrl} className="button-primary" />
          <SharePassButton link={link} qrCode={qrCode} />
          {children}
        </div>
      </div>

      <div className="grid place-items-center border-t-2 border-dashed border-line p-6 sm:border-l-2 sm:border-t-0 sm:p-5">
        <QRCodeSVG
          ref={qrCode}
          value={link.shortUrl}
          title={`QR code for ${link.shortUrl}`}
          size={112}
          fgColor="#15171a"
        />
      </div>
    </section>
  );
}

/** One small label with its value underneath, such as "Seats, 2 of 2 left". */
function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-soft">{label}</dt>
      <dd className="break-words font-semibold">{value}</dd>
    </div>
  );
}
