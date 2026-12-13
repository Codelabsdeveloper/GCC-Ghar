import pg from "pg";

const client = new pg.Client({ connectionString: "postgresql://apniva:apniva@localhost:5433/postgres" });
await client.connect();
await client.query("SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = 'apniva' AND pid <> pg_backend_pid()");
await client.query("DROP DATABASE IF EXISTS apniva");
await client.query("CREATE DATABASE apniva WITH ENCODING 'UTF8' TEMPLATE template0");
console.log("recreated utf8 database");
await client.end();
