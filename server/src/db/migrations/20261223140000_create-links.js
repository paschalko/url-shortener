const {
  createOnUpdateTrigger,
  createUpdateAtTriggerFunction,
  dropUpdatedAtTriggerFunction,
} = require("../util/db-util");

/**
 * Two tables: one for the links themselves, and one with a row per click.
 *
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = async function (knex) {
  await createUpdateAtTriggerFunction(knex);

  await knex.schema.createTable("links", (t) => {
    t.uuid("id", { primaryKey: true }).defaultTo(knex.fn.uuid());

    // Being unique also gives this column an index, and that index is exactly
    // what a redirect needs to find its link quickly.
    t.string("slug", 32).notNullable().unique();
    t.text("destinationUrl").notNullable();

    // We keep a hash of the owner's token rather than the token itself. If this
    // table ever leaked, nobody could use it to take over someone's links.
    t.string("ownerHash", 64).notNullable();

    t.timestamp("expiresAt");

    // Where to send people who arrive after the link has expired or filled up.
    // Without one, they see a short message instead.
    t.text("fallbackUrl");

    // For limited links: how many clicks are allowed, and how many are gone.
    // An empty maxClicks means the link has no limit.
    t.integer("maxClicks");
    t.integer("usedClicks").notNullable().defaultTo(0);

    // Deleting a link only fills in this date. The row stays, so the slug stays
    // taken, and a stranger can't claim an old link that people still have.
    t.timestamp("deletedAt");

    t.timestamps(true, true, true);

    // The "your links" list filters by owner and sorts by date.
    t.index(["ownerHash", "createdAt"]);
  });
  await createOnUpdateTrigger(knex, "links");

  await knex.schema.createTable("link_clicks", (t) => {
    t.bigIncrements("id");
    t.uuid("linkId")
      .notNullable()
      .references("id")
      .inTable("links")
      .onDelete("CASCADE");
    t.timestamp("clickedAt").notNullable();
    t.string("referrerHost", 255);

    // The stats always ask for one link over a stretch of time.
    t.index(["linkId", "clickedAt"]);
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = async function (knex) {
  await knex.schema.dropTable("link_clicks");
  await knex.schema.dropTable("links");
  await dropUpdatedAtTriggerFunction(knex);
};
