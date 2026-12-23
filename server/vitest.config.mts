import { defineConfig } from "vitest/config";

const base =
  process.env.DB_CONNECTION_URI ?? "postgres://rff:rff@localhost/rff?sslmode=disable";
const testDatabase = new URL(base);
testDatabase.pathname = "/rff_test";

export default defineConfig({
  test: {
    globalSetup: "./test/global-setup.ts",
    // The API tests share one database.
    fileParallelism: false,
    env: {
      ADMIN_DB_CONNECTION_URI: base,
      DB_CONNECTION_URI: testDatabase.href,
      SHORT_LINK_BASE_URL: "http://sho.rt",
      CREATE_LIMIT_PER_MINUTE: "1000",
    },
  },
});
