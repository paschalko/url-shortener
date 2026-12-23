import dotenv from "dotenv";
import path from "path";

/**
 * Every setting the server has, read once when it starts. If one is wrong we
 * stop right away with a clear message, instead of failing in some odd way
 * later on.
 */

// Docker passes the settings in for us. When you run the server without Docker,
// they come from the .env file in the root of the project.
dotenv.config({ path: path.join(__dirname, "../../.env") });

function positiveInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`${name} must be a positive integer, got "${raw}"`);
  }
  return value;
}

const withoutTrailingSlash = (url: string) => url.replace(/\/+$/, "");

export const config = {
  port: positiveInt("PORT", 8000),
  databaseUrl:
    process.env.DB_CONNECTION_URI ??
    "postgres://rff:rff@localhost/rff?sslmode=disable",
  /** Public origin that short links are built from. */
  shortLinkBaseUrl: withoutTrailingSlash(
    process.env.SHORT_LINK_BASE_URL ?? "http://localhost:8000",
  ),
  /** Where the web app lives; dead-link pages point back to it. */
  clientUrl: withoutTrailingSlash(
    process.env.CLIENT_URL ?? "http://localhost:3000",
  ),
  /** How many links to keep in memory, and for how long. */
  cacheMaxEntries: positiveInt("CACHE_MAX_ENTRIES", 10_000),
  cacheTtlMs: positiveInt("CACHE_TTL_SECONDS", 60) * 1000,
  /** How many links one IP address can create per minute. */
  createLimitPerMinute: positiveInt("CREATE_LIMIT_PER_MINUTE", 60),
};
