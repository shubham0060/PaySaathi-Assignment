import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { GetCustomerSummariesUseCase } from "../../application/use-cases/get-customer-summaries";
import type { GetOverdueInvoicesUseCase } from "../../application/use-cases/get-overdue-invoices";
import type { RunSyncUseCase } from "../../application/use-cases/run-sync";
import type { Queryable } from "../../infrastructure/database/queryable";
import type { SyncRunRepository } from "../../domain/repositories";

const asOfQuerySchema = z.object({
  asOf: z.string().date().optional(),
});

function resolveAsOfDate(input: unknown): Date {
  const query = asOfQuerySchema.parse(input);
  return query.asOf ? new Date(`${query.asOf}T00:00:00.000Z`) : new Date();
}

export interface RouteDependencies {
  db: Queryable;
  syncRuns: SyncRunRepository;
  runSync: RunSyncUseCase;
  getCustomerSummaries: GetCustomerSummariesUseCase;
  getOverdueInvoices: GetOverdueInvoicesUseCase;
}

export function registerRoutes(
  app: FastifyInstance,
  dependencies: RouteDependencies,
): void {
  app.get("/health", async () => {
    await dependencies.db.query("SELECT 1");
    return { status: "ok" };
  });

  app.post("/api/sync", async (_request, reply) => {
    try {
      const syncRun = await dependencies.runSync.execute();
      reply.code(202);
      return { data: syncRun };
    } catch (error) {
      reply.code(502);
      return {
        error: error instanceof Error ? error.message : "Failed to run sync",
      };
    }
  });

  app.get("/api/sync-runs", async (request) => {
    const limitQuery = z.object({
      limit: z.coerce.number().int().positive().max(50).default(10),
    });
    const query = limitQuery.parse(request.query);
    const syncRuns = await dependencies.syncRuns.listRecent(query.limit);
    return { data: syncRuns };
  });

  app.get("/api/customers/receivables", async (request) => {
    const asOfDate = resolveAsOfDate(request.query);
    const summaries = await dependencies.getCustomerSummaries.execute(asOfDate);
    return { data: summaries, meta: { asOf: asOfDate.toISOString() } };
  });

  app.get("/api/customers/:customerExternalId/receivables", async (request, reply) => {
    const paramsSchema = z.object({ customerExternalId: z.string().min(1) });
    const { customerExternalId } = paramsSchema.parse(request.params);
    const asOfDate = resolveAsOfDate(request.query);
    const summaries = await dependencies.getCustomerSummaries.execute(asOfDate);
    const match = summaries.find((summary) => summary.customerExternalId === customerExternalId);

    if (!match) {
      reply.code(404);
      return { error: `Customer ${customerExternalId} was not found` };
    }

    return { data: match, meta: { asOf: asOfDate.toISOString() } };
  });

  app.get("/api/invoices/overdue", async (request) => {
    const asOfDate = resolveAsOfDate(request.query);
    const overdueInvoices = await dependencies.getOverdueInvoices.execute(asOfDate);
    return { data: overdueInvoices, meta: { asOf: asOfDate.toISOString() } };
  });
}