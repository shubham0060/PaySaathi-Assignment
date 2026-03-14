import { describe, expect, it } from "vitest";
import {
  buildCustomerReceivablesSummaries,
  buildOverdueInvoiceSummaries,
} from "../../src/domain/receivables";
import type { InvoiceBalanceRecord } from "../../src/domain/models";

const balances: InvoiceBalanceRecord[] = [
  {
    invoiceExternalId: "inv-1001",
    invoiceNumber: "AC-1001",
    customerExternalId: "cust-acme",
    customerName: "Acme Retail",
    currency: "INR",
    issuedDate: "2026-01-10",
    dueDate: "2026-01-25",
    totalAmountCents: 150000,
    paidAmountCents: 0,
    sourceStatus: "sent",
  },
  {
    invoiceExternalId: "inv-1002",
    invoiceNumber: "AC-1002",
    customerExternalId: "cust-acme",
    customerName: "Acme Retail",
    currency: "INR",
    issuedDate: "2026-02-10",
    dueDate: "2026-03-01",
    totalAmountCents: 90000,
    paidAmountCents: 30000,
    sourceStatus: "partial",
  },
  {
    invoiceExternalId: "inv-2001",
    invoiceNumber: "BR-2001",
    customerExternalId: "cust-bright",
    customerName: "Bright Manufacturing",
    currency: "INR",
    issuedDate: "2026-03-05",
    dueDate: "2026-04-05",
    totalAmountCents: 200000,
    paidAmountCents: 0,
    sourceStatus: "sent",
  },
  {
    invoiceExternalId: "inv-3001",
    invoiceNumber: "CL-3001",
    customerExternalId: "cust-clear",
    customerName: "Clear Ledger Foods",
    currency: "INR",
    issuedDate: "2026-01-01",
    dueDate: "2026-01-15",
    totalAmountCents: 50000,
    paidAmountCents: 50000,
    sourceStatus: "paid",
  },
];

describe("receivables helpers", () => {
  it("builds customer summaries with outstanding and overdue balances", () => {
    const summaries = buildCustomerReceivablesSummaries(balances, new Date("2026-03-14T00:00:00.000Z"));

    expect(summaries).toHaveLength(3);
    expect(summaries[0]).toMatchObject({
      customerExternalId: "cust-acme",
      openInvoiceCount: 2,
      overdueInvoiceCount: 2,
    });
    expect(summaries[0].outstandingBalance).toMatchObject({ cents: 210000, value: "2100.00" });
    expect(summaries[1].outstandingBalance).toMatchObject({ cents: 200000, value: "2000.00" });
    expect(summaries[2].outstandingBalance).toMatchObject({ cents: 0, value: "0.00" });
  });

  it("builds overdue invoice summaries with derived day counts", () => {
    const overdue = buildOverdueInvoiceSummaries(balances, new Date("2026-03-14T00:00:00.000Z"));

    expect(overdue).toHaveLength(2);
    expect(overdue[0]).toMatchObject({
      invoiceExternalId: "inv-1001",
      daysOverdue: 48,
    });
    expect(overdue[1]).toMatchObject({
      invoiceExternalId: "inv-1002",
      daysOverdue: 13,
    });
  });
});