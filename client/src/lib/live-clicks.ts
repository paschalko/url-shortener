import { openClickStream } from "./api";

export interface LiveClick {
  clickedAt: string;
  referrerHost: string | null;
}

interface Handlers {
  onConnect?: () => void;
  onDisconnect?: () => void;
  /** We may have missed clicks while we were gone, so this is the time to catch up. */
  onReconnect: () => void;
  onClick: (click: LiveClick) => void;
}

const RETRY_MS = 3000;

/**
 * Listens for clicks on one link. Returns a function that stops listening.
 *
 * Browsers have EventSource for this, but it can't send headers, and we need one
 * to prove that the link is ours. Putting the token in the address would work
 * too, except that addresses end up in logs. So we read the stream ourselves.
 */
export function watchClicks(slug: string, handlers: Handlers): () => void {
  const hangUp = new AbortController();
  void keepListening(slug, handlers, hangUp.signal);
  return () => hangUp.abort();
}

async function keepListening(slug: string, handlers: Handlers, signal: AbortSignal) {
  let connectedBefore = false;
  while (!signal.aborted) {
    try {
      const stream = await openClickStream(slug, signal);
      handlers.onConnect?.();
      if (connectedBefore) handlers.onReconnect();
      connectedBefore = true;
      await readClicks(stream, handlers.onClick);
    } catch {
      // The server restarted or the wifi dropped. We try again below.
    }
    if (signal.aborted) return;
    handlers.onDisconnect?.();
    await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
  }
}

async function readClicks(stream: ReadableStream<Uint8Array>, onClick: Handlers["onClick"]) {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let unread = "";

  for (;;) {
    const { done, value } = await reader.read();
    if (done) return;

    // Messages end with an empty line, but they can arrive cut in half. So we
    // hold on to whatever comes after the last empty line until the rest is in.
    unread += decoder.decode(value, { stream: true });
    const messages = unread.split("\n\n");
    unread = messages.pop() ?? "";

    for (const message of messages) {
      const data = message.split("\n").find((line) => line.startsWith("data: "));
      if (data) onClick(JSON.parse(data.slice("data: ".length)));
    }
  }
}
