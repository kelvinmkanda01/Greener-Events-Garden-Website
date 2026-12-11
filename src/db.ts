import pg from "pg";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { config } from "./config.js";

const { Pool } = pg;

export const db = new Pool({
  connectionString: config.DATABASE_URL,
  ssl: config.DATABASE_SSL === "true" ? { rejectUnauthorized: true } : undefined,
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000
});

export async function runMigrations(): Promise<void> {
  const migrationPath = path.resolve(process.cwd(), "migrations/001_initial.sql");
  const sql = await readFile(migrationPath, "utf8");
  await db.query(sql);
}

export async function closeDatabase(): Promise<void> {
  await db.end();
}