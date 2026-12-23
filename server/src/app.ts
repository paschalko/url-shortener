import cors from "cors";
import express from "express";
import { db } from "./db/knex";
import { ApiError, errorHandler } from "./errors";
import { linksRouter } from "./links/api-routes";
import { handleHome, handleRedirect } from "./links/redirect-route";

/**
 * Puts the app together without starting it. The tests use this too, so they
 * can send requests straight to it without opening a port.
 */
export function createApp() {
  const app = express();
  app.disable("x-powered-by");

  // Docker calls this to find out when we are ready for visitors.
  app.get("/health", async (_req, res) => {
    await db.raw("select 1");
    res.json({ status: "ok" });
  });

  // Any website may call the API. That is safe here because we don't use
  // cookies, so another site has no way of borrowing a visitor's identity.
  app.use("/api", cors(), express.json({ limit: "20kb" }));
  app.use("/api/links", linksRouter);
  app.use("/api", () => {
    throw new ApiError(404, "NOT_FOUND", "There is no such endpoint.");
  });

  // Short links come last, because /:slug would match almost anything.
  app.get("/", handleHome);
  app.get("/:slug", handleRedirect);

  app.use(errorHandler);
  return app;
}
