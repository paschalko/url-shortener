import { knex } from "knex";
import { config } from "../config";

// The one database connection pool that the whole server shares. Whether it uses
// SSL depends on `sslmode` in the connection string, so there is nothing to set
// here when you move from your own machine to a hosted database.
export const db = knex({ client: "pg", connection: config.databaseUrl });
