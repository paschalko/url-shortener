import { db } from "../db/knex";

/**
 * All the SQL lives in this file. Nothing else in the app knows how links are
 * stored, so a change to the tables stays in one place.
 */

export interface LinkRow {
  id: string;
  slug: string;
  destinationUrl: string;
  ownerHash: string;
  expiresAt: Date | null;
  fallbackUrl: string | null;
  maxClicks: number | null;
  usedClicks: number;
  deletedAt: Date | null;
  createdAt: Date;
}

export type NewLinkRow = Pick<
  LinkRow,
  "slug" | "destinationUrl" | "ownerHash" | "expiresAt" | "fallbackUrl" | "maxClicks"
>;

export type LinkWithClicks = LinkRow & { clickCount: number };

/** The few fields a redirect needs. Keeping it small keeps the cache small. */
export type RedirectTarget = Pick<
  LinkRow,
  "id" | "destinationUrl" | "expiresAt" | "fallbackUrl" | "maxClicks"
>;

export interface Click {
  linkId: string;
  clickedAt: Date;
  referrerHost: string | null;
}

export interface LinkStats {
  daily: { date: string; clicks: number }[];
  referrers: { host: string | null; clicks: number }[];
}

const STATS_DAYS = 30;
const TOP_REFERRERS = 5;

/** Start every link query from here, so deleted links can't slip through. */
function activeLinks() {
  return db<LinkRow>("links").whereNull("deletedAt");
}

/** Adds the number of clicks to each link that a query returns. */
function clickCountColumn() {
  return db.raw(
    `(select count(*)::int from link_clicks where "linkId" = links.id) as "clickCount"`,
  );
}

/**
 * Saves a new link, or returns null if the slug is taken. A deleted link still
 * counts as taken.
 */
export async function insertLink(link: NewLinkRow): Promise<LinkRow | null> {
  const [row] = await db<LinkRow>("links")
    .insert(link)
    .onConflict("slug")
    .ignore()
    .returning("*");
  return row ?? null;
}

/** Tells you which of these slugs are in use, deleted links included. */
export async function findTakenSlugs(slugs: string[]): Promise<Set<string>> {
  const rows = await db<LinkRow>("links").whereIn("slug", slugs).select("slug");
  return new Set(rows.map((row) => row.slug));
}

export async function findRedirectTarget(slug: string): Promise<RedirectTarget | null> {
  const row = await activeLinks()
    .where({ slug })
    .first("id", "destinationUrl", "expiresAt", "fallbackUrl", "maxClicks");
  return row ?? null;
}

/**
 * Takes one seat on a limited link. Returns false if there are none left.
 *
 * The check and the update happen in a single statement on purpose. If we read
 * the number first and wrote it back after, two people arriving together could
 * both see one seat left, and both would get in.
 */
export async function claimClick(linkId: string): Promise<boolean> {
  const updated = await activeLinks()
    .where({ id: linkId })
    .whereRaw('"usedClicks" < "maxClicks"')
    .increment("usedClicks", 1);
  return updated > 0;
}

export async function findOwnedLink(
  ownerHash: string,
  slug: string,
): Promise<LinkWithClicks | null> {
  const row = await activeLinks()
    .where({ ownerHash, slug })
    .first("links.*", clickCountColumn());
  return (row as LinkWithClicks | undefined) ?? null;
}

export async function listOwnedLinks(
  ownerHash: string,
  { search, page, pageSize }: { search: string; page: number; pageSize: number },
): Promise<{ links: LinkWithClicks[]; total: number }> {
  const matching = activeLinks().where({ ownerHash });

  if (search) {
    // In a LIKE search, % and _ stand for "anything". We escape them so that
    // searching for "summer_sale" finds exactly that.
    const escaped = search.replace(/[\\%_]/g, "\\$&");
    const pattern = `%${escaped}%`;
    matching.andWhere((query) =>
      query.whereILike("slug", pattern).orWhereILike("destinationUrl", pattern),
    );
  }

  const [links, [{ count }]] = await Promise.all([
    matching
      .clone()
      .select("links.*", clickCountColumn())
      // The id settles ties, so a link never shows up on two pages.
      .orderBy([{ column: "createdAt", order: "desc" }, { column: "id" }])
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    matching.clone().count({ count: "*" }),
  ]);

  // Postgres returns counts as text, because they can be too big for a number.
  return { links: links as LinkWithClicks[], total: Number(count) };
}

/** Returns false if there is no such link, or if it belongs to someone else. */
export async function updateOwnedLink(
  ownerHash: string,
  slug: string,
  changes: Partial<
    Pick<LinkRow, "destinationUrl" | "expiresAt" | "fallbackUrl" | "deletedAt">
  >,
): Promise<boolean> {
  const updated = await activeLinks().where({ ownerHash, slug }).update(changes);
  return updated > 0;
}

/**
 * Saves a batch of clicks in one query.
 *
 * Clicks whose link no longer exists are left out. A plain insert would reject
 * the whole batch because of one bad row, and since failed batches are tried
 * again, that one row would block every click after it.
 */
export async function insertClicks(clicks: Click[]): Promise<void> {
  await db.raw(
    `insert into link_clicks ("linkId", "clickedAt", "referrerHost")
     select click."linkId", click."clickedAt", click."referrerHost"
       from json_to_recordset(?::json) as click(
              "linkId" uuid, "clickedAt" timestamptz, "referrerHost" text
            )
      where exists (select 1 from links where links.id = click."linkId")`,
    [JSON.stringify(clicks)],
  );
}

export async function getLinkStats(linkId: string): Promise<LinkStats> {
  const [daily, referrers] = await Promise.all([
    // generate_series writes out the last 30 days one by one, and we attach the
    // clicks to them. That way a quiet day shows up as zero instead of missing,
    // and the chart has no holes in it. Days start at midnight UTC.
    db.raw(
      `select to_char(day, 'YYYY-MM-DD') as date, count(click.id)::int as clicks
         from generate_series(
                (now() at time zone 'utc')::date - (?::int - 1),
                (now() at time zone 'utc')::date,
                interval '1 day'
              ) as day
         left join link_clicks as click
           on click."linkId" = ?
          and click."clickedAt" >= day at time zone 'utc'
          and click."clickedAt" < (day + interval '1 day') at time zone 'utc'
        group by day
        order by day`,
      [STATS_DAYS, linkId],
    ),
    db("link_clicks")
      .where({ linkId })
      .select({ host: "referrerHost" }, db.raw("count(*)::int as clicks"))
      .groupBy("referrerHost")
      .orderBy("clicks", "desc")
      .limit(TOP_REFERRERS),
  ]);

  return {
    daily: daily.rows,
    referrers: referrers as LinkStats["referrers"],
  };
}
