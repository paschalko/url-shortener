const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";
const OWNER_TOKEN_KEY = "url-shortener-owner-token";

export interface ShortLink {
  slug: string;
  shortUrl: string;
  destinationUrl: string;
  expiresAt: string | null;
  /** Where people go once the link has expired or filled up. */
  fallbackUrl: string | null;
  createdAt: string;
  clickCount: number;
  /** Both are null when the link has no limit. */
  maxClicks: number | null;
  clicksLeft: number | null;
}

export interface LinkStats {
  daily: { date: string; clicks: number }[];
  referrers: { host: string | null; clicks: number }[];
}

export interface CreateLinkInput {
  destinationUrl: string;
  slug?: string;
  slugStyle?: "random" | "friendly";
  expiresAt?: string;
  maxClicks?: number;
  fallbackUrl?: string;
  utm?: { source?: string; medium?: string; campaign?: string };
}

export interface LinkChanges {
  destinationUrl?: string;
  expiresAt?: string | null;
  fallbackUrl?: string | null;
}

export type FieldErrors = Record<string, string>;

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status = 0,
    readonly fields: FieldErrors = {},
    /** Free endings to offer when the one they asked for is taken. */
    readonly suggestions: string[] = [],
  ) {
    super(message);
  }
}

/**
 * There are no accounts. The first time you visit, your browser makes up a long
 * random token and keeps it. The server uses it to tell your links from everyone
 * else's, so clearing your browser data means losing access to them.
 */
function ownerToken(): string {
  let token = localStorage.getItem(OWNER_TOKEN_KEY);
  if (!token) {
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    token = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    localStorage.setItem(OWNER_TOKEN_KEY, token);
  }
  return token;
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/links${path}`, {
      method,
      headers: {
        "X-Owner-Token": ownerToken(),
        ...(body !== undefined && { "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError("We can't reach the server. Check your connection and try again.");
  }

  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(
      data?.error?.message ?? "Something went wrong. Try again.",
      response.status,
      data?.error?.fields,
      data?.error?.suggestions,
    );
  }
  return data;
}

const linkPath = (slug: string) => `/${encodeURIComponent(slug)}`;

export const createLink = async (input: CreateLinkInput) =>
  (await request<{ link: ShortLink }>("POST", "", input)).link;

export const listLinks = (search: string, page: number) =>
  request<{ links: ShortLink[]; total: number; pageSize: number }>(
    "GET",
    `?${new URLSearchParams({ search, page: String(page) })}`,
  );

export const getLink = async (slug: string) =>
  (await request<{ link: ShortLink }>("GET", linkPath(slug))).link;

export const getStats = async (slug: string) =>
  (await request<{ stats: LinkStats }>("GET", `${linkPath(slug)}/stats`)).stats;

/** Opens a connection that stays open. See live-clicks.ts for the rest. */
export async function openClickStream(slug: string, signal: AbortSignal) {
  const response = await fetch(`${API_URL}/api/links${linkPath(slug)}/live`, {
    headers: { "X-Owner-Token": ownerToken() },
    signal,
  });
  if (!response.ok || !response.body) throw new ApiError("Live clicks are not available.");
  return response.body;
}

export const updateLink = async (slug: string, changes: LinkChanges) =>
  (await request<{ link: ShortLink }>("PATCH", linkPath(slug), changes)).link;

export const deleteLink = (slug: string) => request<void>("DELETE", linkPath(slug));

export const toApiError = (err: unknown): ApiError =>
  err instanceof ApiError ? err : new ApiError("Something went wrong. Try again.");
