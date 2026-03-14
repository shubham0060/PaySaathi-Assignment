import { buildApp } from "./app";
import { loadEnv } from "./config/env";

async function startServer(): Promise<void> {
  const env = loadEnv();
  const app = await buildApp({ env });

  await app.listen({
    host: env.APP_HOST,
    port: env.APP_PORT,
  });
}

void startServer();