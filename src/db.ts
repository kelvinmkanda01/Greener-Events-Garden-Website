import pg from "pg";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { config } from "./config.js";

const { Pool } = pg;

export const db = new Pool({
  connectionString: config.DATABASE_URL,
  ...(config.DATABASE_SSL === "true" ? { ssl: { rejectUnauthorized: true } } : {}),
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000
});

export async function runMigrations(): Promise<void> {
  const migrationsDirectory = path.resolve(process.cwd(), "migrations");
  const migrationFiles = (await readdir(migrationsDirectory))
    .filter((file) => /^\d+_[a-z0-9_-]+\.sql$/i.test(file))
    .sort();

  const client = await db.connect();
  try {
    await client.query("SELECT pg_advisory_lock($1)", [74120931]);
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        migration_name TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    for (const migrationName of migrationFiles) {
      const alreadyApplied = await client.query(
        "SELECT 1 FROM schema_migrations WHERE migration_name = $1",
        [migrationName]
      );
      if (alreadyApplied.rowCount) continue;

      const migrationSql = await readFile(
        path.join(migrationsDirectory, migrationName),
        "utf8"
      );

      await client.query("BEGIN");
      try {
        await client.query(migrationSql);
        await client.query(
          "INSERT INTO schema_migrations (migration_name) VALUES ($1)",
          [migrationName]
        );
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      }
    }
  } finally {
    try {
      await client.query("SELECT pg_advisory_unlock($1)", [74120931]);
    } finally {
      client.release();
    }
  }
}

export async function closeDatabase(): Promise<void> {
  await db.end();
}