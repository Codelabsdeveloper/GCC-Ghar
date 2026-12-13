import EmbeddedPostgres from "embedded-postgres";
import fs from "fs";
import path from "path";
import pg from "pg";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const databaseDir = path.join(root, "tmp", "pgdata");
const pgServer = new EmbeddedPostgres({
  databaseDir,
  port: 5433,
  user: "apniva",
  password: "apniva",
  persistent: true,
  initdbFlags: ["--encoding=UTF8", "--locale=C"],
  onLog: (message) => process.stdout.write(`${message}\n`),
  onError: (message) => process.stderr.write(`${message}\n`),
});

if (!fs.existsSync(path.join(databaseDir, "PG_VERSION"))) {
  await pgServer.initialise();
}
await pgServer.start();
const client = new pg.Client({ connectionString: "postgresql://apniva:apniva@localhost:5433/postgres" });
await client.connect();
const existing = await client.query("SELECT 1 FROM pg_database WHERE datname = 'apniva'");
if (existing.rowCount === 0) {
  await client.query("CREATE DATABASE apniva WITH ENCODING 'UTF8' TEMPLATE template0");
}
await client.end();
process.stdout.write("postgres ready on 5433\n");
setInterval(() => {}, 1_000_000);
