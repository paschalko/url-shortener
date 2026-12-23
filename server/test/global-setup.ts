import { knex } from "knex";
import path from "path";
import type { TestProject } from "vitest/node";

/** Recreates a separate rff_test database, so tests never touch development data. */
export default async function setup(project: TestProject) {
  const { ADMIN_DB_CONNECTION_URI, DB_CONNECTION_URI } = project.config.env;

  const admin = knex({ client: "pg", connection: ADMIN_DB_CONNECTION_URI });
  await admin.raw("drop database if exists rff_test with (force)");
  await admin.raw("create database rff_test");
  await admin.destroy();

  const test = knex({ client: "pg", connection: DB_CONNECTION_URI });
  await test.migrate.latest({
    directory: path.join(__dirname, "../src/db/migrations"),
  });
  await test.destroy();
}
