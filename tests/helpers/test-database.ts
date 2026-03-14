import path from "node:path";
import { newDb } from "pg-mem";
import { runMigrations } from "../../src/infrastructure/database/migrations";
import type { AppEnv } from "../../src/config/env";
import type { Queryable } from "../../src/infrastructure/database/queryable";

export interface TestPool extends Queryable {
  end(): Promise<void>;
}

export async function createTestDatabase() {
  const db = newDb({
    autoCreateForeignKeyIndices: true,
  });
  const adapter = db.adapters.createPg() as unknown as { Pool: new () => TestPool };
  const pool = new adapter.Pool();

  await runMigrations(pool, path.resolve(process.cwd(), "migrations"));

  return { pool };
}

export function createTestEnv(overrides?: Partial<AppEnv>): AppEnv {
  return {
    NODE_ENV: "test",
    APP_PORT: 3000,
    APP_HOST: "127.0.0.1",
    DATABASE_URL: "postgres://test:test@localhost:5432/test",
    SYNC_BATCH_SIZE: 2,
    DEFAULT_PROVIDER: "mock",
    ...overrides,
  };
}