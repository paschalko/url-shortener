import { QRCodeSVG } from "qrcode.react";
import { useRef, type ReactNode } from "react";
import type { ShortLink } from "../lib/api";
import { formatDateTime } from "../lib/dates";
import { describeSeats, linkStatus } from "../lib/link-status";
import { withoutScheme } from "../lib/url";
import CopyButton from "./CopyButton";
import SharePassButton from "./SharePassButton";

interface Props {
  link: ShortLink;
  /** Extra buttons, which differ between the home page and the link page. */
  children?: ReactNode;
}

/** A short link drawn as a boarding pass, with its QR code on the stub. */
export default function ShortLinkPass({ link, children }: Props) {
  const qrCode = useRef<SVGSVGElement>(null);

  return (
    <section
      aria-label={`Short link ${link.slug}`}
      className="flex flex-col overflow-hidden rounded-xl bg-sign sm:flex-row"
    >
      <div className="min-w-0 flex-1 p-5 sm:p-7">
        <a
          href={link.shortUrl}
          target="_blank"
          rel="noreferrer"
          className="break-words font-mono text-2xl font-bold hover:underline sm:text-3xl"
        >
          {withoutScheme(link.shortUrl)}
        </a>

        <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4">
          <Detail label="Destination" value={link.destinationUrl} wide />
          <Detail label="Seats" value={describeSeats(link)} />
          <Detail
            label={linkStatus(link) === "expired" ? "Expired" : "Boards until"}
            value={link.expiresAt ? formatDateTime(link.expiresAt) : "Any time"}
          />
          {link.fallbackUrl && <Detail label="Late visitors go to" value={link.fallbackUrl} wide />}
        </dl>

        <div className="mt-6 flex flex-wrap gap-3">
          <CopyButton text={link.shortUrl} className="button bg-ink text-white hover:bg-ink/85" />
          <SharePassButton link={link} qrCode={qrCode} />
          {children}
        </div>
      </div>

      <div className="tear-line relative flex flex-col items-center justify-center gap-3 p-7">
        <div className="rounded-lg bg-white p-3">
          <QRCodeSVG
            ref={qrCode}
            value={link.shortUrl}
            title={`QR code for ${link.shortUrl}`}
            size={148}
            fgColor="#14181f"
          />
        </div>
        <p className="font-medium">Scan to board</p>
      </div>
    </section>
  );
}

function Detail({ label, value, wide = false }: { label: string; value: string; wide?: boolean }) {
  return (
    <div className={wide ? "col-span-2" : ""}>
      <dt className="text-base">{label}</dt>
      <dd className="line-clamp-2 break-words font-semibold">{value}</dd>
    </div>
  );
}
