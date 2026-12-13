const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const sql = execSync("npx prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script", {
  cwd: path.join(__dirname, ".."),
  encoding: "utf8",
  maxBuffer: 20 * 1024 * 1024,
});

const extra = `
CREATE OR REPLACE FUNCTION apniva_block_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'This record is append-only';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER booking_status_history_immutable
  BEFORE UPDATE OR DELETE ON "BookingStatusHistory"
  FOR EACH ROW EXECUTE FUNCTION apniva_block_mutation();

CREATE TRIGGER visit_report_immutable
  BEFORE UPDATE OR DELETE ON "VisitReport"
  FOR EACH ROW EXECUTE FUNCTION apniva_block_mutation();

CREATE TRIGGER audit_log_immutable
  BEFORE UPDATE OR DELETE ON "AuditLog"
  FOR EACH ROW EXECUTE FUNCTION apniva_block_mutation();
`;

const target = path.join(__dirname, "../prisma/migrations/20260413000000_init/migration.sql");
fs.writeFileSync(target, `${sql.trim()}\n${extra}`);
console.log(`wrote ${target} (${fs.statSync(target).size} bytes)`);
