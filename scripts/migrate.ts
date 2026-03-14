import path from "node:path";
import { loadEnv } from "../src/config/env";
import { runMigrations } from "../src/infrastructure/database/migrations";
import { createPool } from "../src/infrastructure/database/pool";

async function main(): Promise<void> {
  const env = loadEnv();
  const pool = createPool(env.DATABASE_URL);

  try {
    const applied = await runMigrations(pool, path.resolve(process.cwd(), "migrations"));

    if (applied.length === 0) {
      console.log("No migrations applied.");
      return;
    }

    console.log(`Applied migrations: ${applied.join(", ")}`);
  } finally {
    await pool.end();
  }
}

void main();