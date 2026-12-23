import { useEffect, useState } from "react";

interface Props {
  text: string;
  className?: string;
}

const LABELS = { idle: "Copy link", copied: "Copied", failed: "Copy failed" };

export default function CopyButton({ text, className = "button-secondary" }: Props) {
  const [status, setStatus] = useState<keyof typeof LABELS>("idle");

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
      setStatus("failed");
    }
  }

  return (
    <button type="button" onClick={copy} className={className} aria-label={`${LABELS[status]} ${text}`}>
      <span aria-live="polite">{LABELS[status]}</span>
    </button>
  );
}
