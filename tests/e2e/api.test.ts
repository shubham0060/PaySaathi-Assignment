import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../../src/app";
import { MockAccountingProvider } from "../../src/infrastructure/providers/mock-accounting-provider";
import { createTestDatabase, createTestEnv } from "../helpers/test-database";

let app: Awaited<ReturnType<typeof buildApp>>;

beforeEach(async () => {
  const { pool } = await createTestDatabase();
  app = await buildApp({
    env: createTestEnv(),
    db: pool,
    provider: new MockAccountingProvider(),
  });
});

afterEach(async () => {
  if (app) {
    await app.close();
  }
});

describe("API flows", () => {
  it("runs a sync and returns receivables insights", async () => {
    const syncResponse = await app.inject({
      method: "POST",
      url: "/api/sync",
    });
    expect(syncResponse.statusCode).toBe(202);

    const summaryResponse = await app.inject({
      method: "GET",
      url: "/api/customers/receivables?asOf=2026-03-14",
    });
    expect(summaryResponse.statusCode).toBe(200);

    const summaries = summaryResponse.json<{ data: Array<{ customerExternalId: string; outstandingBalance: { cents: number } }> }>();
    expect(summaries.data[0]).toMatchObject({
      customerExternalId: "cust-acme",
    });
    expect(summaries.data[0].outstandingBalance.cents).toBe(210000);

    const overdueResponse = await app.inject({
      method: "GET",
      url: "/api/invoices/overdue?asOf=2026-03-14",
    });
    expect(overdueResponse.statusCode).toBe(200);

    const overdue = overdueResponse.json<{ data: Array<{ invoiceExternalId: string }> }>();
    expect(overdue.data.map((invoice) => invoice.invoiceExternalId)).toEqual([
      "inv-1001",
      "inv-1002",
    ]);
  });

  it("returns a single customer receivables summary by external id", async () => {
    await app.inject({
      method: "POST",
      url: "/api/sync",
    });

    const response = await app.inject({
      method: "GET",
      url: "/api/customers/cust-clear/receivables?asOf=2026-03-14",
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      data: {
        customerExternalId: "cust-clear",
        outstandingBalance: {
          cents: 0,
        },
      },
    });
  });
});