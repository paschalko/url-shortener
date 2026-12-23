/**
 * Helpers for the migrations. Together they keep the "updatedAt" column correct:
 * the database sets it on every update, so our own code can't forget to.
 */

/** Switches this on for one table, unless it's already on. */
module.exports.createOnUpdateTrigger = async (knex, tableName) => {
  const triggerExists = await knex.raw(`
      SELECT EXISTS (
        SELECT 1 
        FROM pg_trigger 
        WHERE tgname = '${tableName}_updatedAt'
      );
    `);

  if (!triggerExists?.rows?.[0]?.exists) {
    return knex.raw(`
        CREATE TRIGGER "${tableName}_updatedAt"
        BEFORE UPDATE ON ${tableName}
        FOR EACH ROW
        EXECUTE PROCEDURE on_update_timestamp();
      `);
  }

  return null;
};

/** Creates the function that sets the date. Run this once, before the one above. */
module.exports.createUpdateAtTriggerFunction = (knex) =>
  knex.raw(`
CREATE OR REPLACE FUNCTION on_update_timestamp() RETURNS TRIGGER AS $$ BEGIN NEW."updatedAt" = NOW();
RETURN NEW;
END;
$$ LANGUAGE plpgsql;
`);

/** Removes the function, and with it the triggers that depend on it. */
module.exports.dropUpdatedAtTriggerFunction = (knex) =>
  knex.raw(`
DROP FUNCTION IF EXISTS on_update_timestamp() CASCADE;
`);
