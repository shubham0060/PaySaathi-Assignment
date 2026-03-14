import { afterEach, describe, expect, it } from "vitest";
import { RunSyncUseCase } from "../../src/application/use-cases/run-sync";
import { MockAccountingProvider } from "../../src/infrastructure/providers/mock-accounting-provider";
import {
  PostgresCustomerRepository,
  PostgresInvoiceRepository,
  PostgresPaymentRepository,
  PostgresSyncRunRepository,
} from "../../src/infrastructure/repositories/postgres-repositories";
import { createTestDatabase, type TestPool } from "../helpers/test-database";

const pools: TestPool[] = [];

afterEach(async () => {
  while (pools.length > 0) {
    const pool = pools.pop();
    if (pool) {
      await pool.end();
    }
  }
});

describe("RunSyncUseCase", () => {
  it("syncs mock data idempotently across repeated runs", async () => {
    const { pool } = await createTestDatabase();
    pools.push(pool);

    const customers = new PostgresCustomerRepository(pool);
    const invoices = new PostgresInvoiceRepository(pool);
    const payments = new PostgresPaymentRepository(pool);
    const syncRuns = new PostgresSyncRunRepository(pool);

    const useCase = new RunSyncUseCase(
      new MockAccountingProvider(),
      { customers, invoices, payments, syncRuns },
      2,
    );

    const firstRun = await useCase.execute();
    const secondRun = await useCase.execute();

    expect(firstRun.customersSynced).toBe(3);
    expect(firstRun.invoicesSynced).toBe(4);
    expect(firstRun.paymentsSynced).toBe(2);
    expect(secondRun.status).toBe("completed");

    const customerCount = await pool.query<{ count: string }>(
      "SELECT COUNT(*)::TEXT AS count FROM customers",
    );
    const invoiceCount = await pool.query<{ count: string }>(
      "SELECT COUNT(*)::TEXT AS count FROM invoices",
    );
    const paymentCount = await pool.query<{ count: string }>(
      "SELECT COUNT(*)::TEXT AS count FROM payments",
    );
    const syncRunCount = await pool.query<{ count: string }>(
      "SELECT COUNT(*)::TEXT AS count FROM sync_runs",
    );

    expect(customerCount.rows[0].count).toBe("3");
    expect(invoiceCount.rows[0].count).toBe("4");
    expect(paymentCount.rows[0].count).toBe("2");
    expect(syncRunCount.rows[0].count).toBe("2");

    const balances = await invoices.listBalances();
    expect(balances).toHaveLength(4);
  });
});