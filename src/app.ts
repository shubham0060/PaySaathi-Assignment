import Fastify, { type FastifyInstance } from "fastify";
import { loadEnv, type AppEnv } from "./config/env";
import { GetCustomerSummariesUseCase } from "./application/use-cases/get-customer-summaries";
import { GetOverdueInvoicesUseCase } from "./application/use-cases/get-overdue-invoices";
import { RunSyncUseCase } from "./application/use-cases/run-sync";
import { createPool } from "./infrastructure/database/pool";
import type { Queryable } from "./infrastructure/database/queryable";
import { MockAccountingProvider } from "./infrastructure/providers/mock-accounting-provider";
import { StripeAccountingProvider } from "./infrastructure/providers/stripe-accounting-provider";
import type { ExternalAccountingProvider } from "./infrastructure/providers/external-accounting-provider";
import {
  PostgresCustomerRepository,
  PostgresInvoiceRepository,
  PostgresPaymentRepository,
  PostgresSyncRunRepository,
} from "./infrastructure/repositories/postgres-repositories";
import { registerRoutes } from "./presentation/routes/register-routes";

function createProvider(env: AppEnv): ExternalAccountingProvider {
  if (env.DEFAULT_PROVIDER === "stripe") {
    if (!env.STRIPE_SECRET_KEY) {
      throw new Error("STRIPE_SECRET_KEY is required when DEFAULT_PROVIDER=stripe");
    }

    return new StripeAccountingProvider(env.STRIPE_SECRET_KEY, env.STRIPE_METADATA_SOURCE);
  }

  return new MockAccountingProvider();
}

export interface AppDependencies {
  env: AppEnv;
  db: Queryable & { end?: () => Promise<void> };
  provider: ExternalAccountingProvider;
}

export async function buildApp(partialDependencies?: Partial<AppDependencies>): Promise<FastifyInstance> {
  const env = partialDependencies?.env ?? loadEnv();
  const db = partialDependencies?.db ?? createPool(env.DATABASE_URL);
  const provider = partialDependencies?.provider ?? createProvider(env);

  const customerRepository = new PostgresCustomerRepository(db);
  const invoiceRepository = new PostgresInvoiceRepository(db);
  const paymentRepository = new PostgresPaymentRepository(db);
  const syncRunRepository = new PostgresSyncRunRepository(db);

  const runSync = new RunSyncUseCase(
    provider,
    {
      customers: customerRepository,
      invoices: invoiceRepository,
      payments: paymentRepository,
      syncRuns: syncRunRepository,
    },
    env.SYNC_BATCH_SIZE,
  );

  const app = Fastify({
    logger: env.NODE_ENV !== "test",
  });

  app.setErrorHandler((error, _request, reply) => {
    reply.status(400).send({
      error: error instanceof Error ? error.message : "Unexpected application error",
    });
  });

  registerRoutes(app, {
    db,
    syncRuns: syncRunRepository,
    runSync,
    getCustomerSummaries: new GetCustomerSummariesUseCase(invoiceRepository),
    getOverdueInvoices: new GetOverdueInvoicesUseCase(invoiceRepository),
  });

  app.addHook("onClose", async () => {
    if (typeof db.end === "function") {
      await db.end();
    }
  });

  return app;
}