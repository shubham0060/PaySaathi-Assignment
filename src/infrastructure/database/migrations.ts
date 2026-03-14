import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { Queryable } from "./queryable";

interface MigrationRow {
  version: string;
}

async function ensureMigrationsTable(db: Queryable): Promise<void> {
  await db.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
}

export async function runMigrations(db: Queryable, migrationsDir: string): Promise<string[]> {
  await ensureMigrationsTable(db);

  const appliedRows = await db.query<MigrationRow>(
    "SELECT version FROM schema_migrations ORDER BY version ASC",
  );
  const appliedVersions = new Set(appliedRows.rows.map((row) => row.version));

  const files = (await readdir(migrationsDir))
    .filter((fileName) => fileName.endsWith(".sql"))
    .sort((left, right) => left.localeCompare(right));

  const executed: string[] = [];

  for (const fileName of files) {
    if (appliedVersions.has(fileName)) {
      continue;
    }

    const sql = await readFile(path.join(migrationsDir, fileName), "utf8");
    await db.query(sql);
    await db.query("INSERT INTO schema_migrations(version) VALUES ($1)", [fileName]);
    executed.push(fileName);
  }

  return executed;
}