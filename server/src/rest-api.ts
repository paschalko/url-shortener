import { createApp } from "./app";
import { config } from "./config";
import { db } from "./db/knex";
import { clickRecorder } from "./links/service";

const server = createApp().listen(config.port, (err) => {
  if (err) throw err;
  console.log(`server has started on port ${config.port}`);
});
clickRecorder.start();

/**
 * Docker asks us politely to stop before it pulls the plug. We use that moment
 * to stop taking new visitors and save the clicks that are still in memory.
 */
let shuttingDown = false;
async function shutDown() {
  if (shuttingDown) return;
  shuttingDown = true;

  server.close();
  await clickRecorder.stop();
  await db.destroy();
  process.exit(0);
}

process.on("SIGTERM", shutDown);
process.on("SIGINT", shutDown);
