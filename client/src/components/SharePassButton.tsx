import { useState, type RefObject } from "react";
import type { ShortLink } from "../lib/api";
import { createPassImage } from "../lib/pass-image";

interface Props {
  link: ShortLink;
  qrCode: RefObject<SVGSVGElement | null>;
}

const LABELS = {
  idle: "Share boarding pass",
  working: "Printing…",
  saved: "Saved to downloads",
  failed: "That didn't work. Try again",
};

/**
 * On phones this opens the normal share menu, with the picture ready to send.
 * Many computers don't have one, so there it downloads the picture instead.
 */
export default function SharePassButton({ link, qrCode }: Props) {
  const [status, setStatus] = useState<keyof typeof LABELS>("idle");

  async function share() {
    if (!qrCode.current) return;
    setStatus("working");
    try {
      const file = await createPassImage(link, qrCode.current);
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text: link.shortUrl });
        setStatus("idle");
      } else {
        download(file);
        setStatus("saved");
      }
    } catch (err) {
      // Closing the share menu without picking anything also lands here, and
      // that isn't a failure. The person just changed their mind.
      const changedTheirMind = err instanceof DOMException && err.name === "AbortError";
      setStatus(changedTheirMind ? "idle" : "failed");
    }
  }

  return (
    <button
      type="button"
      onClick={share}
      disabled={status === "working"}
      className="button border border-ink hover:bg-sign-dark"
    >
      <span aria-live="polite">{LABELS[status]}</span>
    </button>
  );
}

function download(file: File): void {
  const url = URL.createObjectURL(file);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = file.name;
  anchor.click();
  // Give the browser a moment to start the download before we let go of it.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
