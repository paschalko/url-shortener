import { useEffect, useState } from "react";

interface Props {
  /** What ends up on the clipboard. */
  text: string;
  className?: string;
}

// The button itself tells you how it went, so we don't need a pop-up for it.
const LABELS = { idle: "Copy link", copied: "Copied", failed: "Copy failed" };

/** Copies a link, and says "Copied" for a moment so you know that it worked. */
export default function CopyButton({ text, className = "button-secondary" }: Props) {
  const [status, setStatus] = useState<keyof typeof LABELS>("idle");

  // Go back to "Copy link" after two seconds. The clean-up matters: if you click
  // again before that, or leave the page, the old timer has to be cancelled.
  useEffect(() => {
    if (status === "idle") return;
    const timer = setTimeout(() => setStatus("idle"), 2000);
    return () => clearTimeout(timer);
  }, [status]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus("copied");
    } catch {
      // Browsers can refuse, for example when the site isn't on https. The link is
      // still on the screen, so you can select it and copy it by hand.
      setStatus("failed");
    }
  }

  // There can be ten of these on one page. The label includes the link, so that a
  // screen reader says which one you are about to copy.
  return (
    <button type="button" onClick={copy} className={className} aria-label={`${LABELS[status]} ${text}`}>
      <span aria-live="polite">{LABELS[status]}</span>
    </button>
  );
}
