import type { Customer, Invoice, Payment } from "../../domain/models";
import type {
  ExternalAccountingProvider,
  PageRequest,
  PageResult,
} from "./external-accounting-provider";

const mockCustomers: Customer[] = [
  {
    externalId: "cust-acme",
    name: "Acme Retail",
    email: "finance@acme.test",
    phone: "+91-900000001",
  },
  {
    externalId: "cust-bright",
    name: "Bright Manufacturing",
    email: "ap@bright.test",
    phone: "+91-900000002",
  },
  {
    externalId: "cust-clear",
    name: "Clear Ledger Foods",
    email: "owner@clear.test",
    phone: "+91-900000003",
  },
];

const mockInvoices: Invoice[] = [
  {
    externalId: "inv-1001",
    externalCustomerId: "cust-acme",
    invoiceNumber: "AC-1001",
    currency: "INR",
    issuedDate: "2026-01-10",
    dueDate: "2026-01-25",
    totalAmountCents: 150000,
    sourceStatus: "sent",
  },
  {
    externalId: "inv-1002",
    externalCustomerId: "cust-acme",
    invoiceNumber: "AC-1002",
    currency: "INR",
    issuedDate: "2026-02-10",
    dueDate: "2026-03-01",
    totalAmountCents: 90000,
    sourceStatus: "partial",
  },
  {
    externalId: "inv-2001",
    externalCustomerId: "cust-bright",
    invoiceNumber: "BR-2001",
    currency: "INR",
    issuedDate: "2026-03-05",
    dueDate: "2026-04-05",
    totalAmountCents: 200000,
    sourceStatus: "sent",
  },
  {
    externalId: "inv-3001",
    externalCustomerId: "cust-clear",
    invoiceNumber: "CL-3001",
    currency: "INR",
    issuedDate: "2026-01-01",
    dueDate: "2026-01-15",
    totalAmountCents: 50000,
    sourceStatus: "paid",
  },
];

const mockPayments: Payment[] = [
  {
    externalId: "pay-9001",
    externalCustomerId: "cust-acme",
    externalInvoiceId: "inv-1002",
    amountCents: 30000,
    currency: "INR",
    paidAt: "2026-02-20T10:00:00.000Z",
    paymentMethod: "bank_transfer",
    reference: "NEFT-001",
  },
  {
    externalId: "pay-9002",
    externalCustomerId: "cust-clear",
    externalInvoiceId: "inv-3001",
    amountCents: 50000,
    currency: "INR",
    paidAt: "2026-01-10T10:00:00.000Z",
    paymentMethod: "upi",
    reference: "UPI-991",
  },
];

function paginate<TItem>(items: TItem[], request: PageRequest): PageResult<TItem> {
  const startIndex = request.cursor ? Number.parseInt(request.cursor, 10) : 0;
  const nextIndex = startIndex + request.batchSize;
  const slice = items.slice(startIndex, nextIndex);

  return {
    items: slice,
    nextCursor: nextIndex < items.length ? String(nextIndex) : undefined,
  };
}

export class MockAccountingProvider implements ExternalAccountingProvider {
  public readonly name = "mock";

  public fetchCustomersPage(request: PageRequest): Promise<PageResult<Customer>> {
    return Promise.resolve(paginate(mockCustomers, request));
  }

  public fetchInvoicesPage(request: PageRequest): Promise<PageResult<Invoice>> {
    return Promise.resolve(paginate(mockInvoices, request));
  }

  public fetchPaymentsPage(request: PageRequest): Promise<PageResult<Payment>> {
    return Promise.resolve(paginate(mockPayments, request));
  }
}