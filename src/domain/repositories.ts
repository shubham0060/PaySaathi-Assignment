import type {
  Customer,
  Invoice,
  InvoiceBalanceRecord,
  Payment,
  PersistedCustomer,
  PersistedInvoice,
  PersistedPayment,
  SyncRun,
  SyncRunStatus,
} from "./models";

export interface CustomerRepository {
  upsert(customer: Customer): Promise<PersistedCustomer>;
  findByExternalId(externalId: string): Promise<PersistedCustomer | null>;
  listAll(): Promise<PersistedCustomer[]>;
}

export interface InvoiceRepository {
  upsert(invoice: Invoice, customerId: number): Promise<PersistedInvoice>;
  findByExternalId(externalId: string): Promise<PersistedInvoice | null>;
  listBalances(): Promise<InvoiceBalanceRecord[]>;
}

export interface PaymentRepository {
  upsert(payment: Payment, customerId: number, invoiceId: number): Promise<PersistedPayment>;
}

export interface SyncRunRepository {
  create(providerName: string): Promise<SyncRun>;
  complete(
    syncRunId: number,
    status: SyncRunStatus,
    counts: {
      customersSynced: number;
      invoicesSynced: number;
      paymentsSynced: number;
    },
    errorMessage?: string,
  ): Promise<void>;
  listRecent(limit: number): Promise<SyncRun[]>;
}