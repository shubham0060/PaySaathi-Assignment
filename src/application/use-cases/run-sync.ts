import type { CustomerRepository, InvoiceRepository, PaymentRepository, SyncRunRepository } from "../../domain/repositories";
import type { SyncRun } from "../../domain/models";
import type {
  ExternalAccountingProvider,
  PageResult,
} from "../../infrastructure/providers/external-accounting-provider";

interface SyncRepositories {
  customers: CustomerRepository;
  invoices: InvoiceRepository;
  payments: PaymentRepository;
  syncRuns: SyncRunRepository;
}

interface SyncCounts {
  customersSynced: number;
  invoicesSynced: number;
  paymentsSynced: number;
}

async function retry<TValue>(operation: () => Promise<TValue>, attempts = 3): Promise<TValue> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (attempt < attempts) {
        await new Promise((resolve) => setTimeout(resolve, attempt * 100));
      }
    }
  }

  throw lastError;
}

async function consumePages<TItem>(
  fetchPage: (cursor?: string) => Promise<PageResult<TItem>>,
  handleItems: (items: TItem[]) => Promise<number>,
): Promise<number> {
  let cursor: string | undefined;
  let totalProcessed = 0;

  do {
    const page = await retry(() => fetchPage(cursor));
    totalProcessed += await handleItems(page.items);
    cursor = page.nextCursor;
  } while (cursor);

  return totalProcessed;
}

export class RunSyncUseCase {
  public constructor(
    private readonly provider: ExternalAccountingProvider,
    private readonly repositories: SyncRepositories,
    private readonly batchSize: number,
  ) {}

  public async execute(): Promise<SyncRun> {
    const syncRun = await this.repositories.syncRuns.create(this.provider.name);
    const counts: SyncCounts = {
      customersSynced: 0,
      invoicesSynced: 0,
      paymentsSynced: 0,
    };

    try {
      counts.customersSynced = await consumePages(
        (cursor) => this.provider.fetchCustomersPage({ cursor, batchSize: this.batchSize }),
        async (customers) => {
          for (const customer of customers) {
            await this.repositories.customers.upsert(customer);
          }
          return customers.length;
        },
      );

      counts.invoicesSynced = await consumePages(
        (cursor) => this.provider.fetchInvoicesPage({ cursor, batchSize: this.batchSize }),
        async (invoices) => {
          for (const invoice of invoices) {
            const customer = await this.repositories.customers.findByExternalId(
              invoice.externalCustomerId,
            );

            if (!customer) {
              throw new Error(
                `Customer ${invoice.externalCustomerId} missing for invoice ${invoice.externalId}`,
              );
            }

            await this.repositories.invoices.upsert(invoice, customer.id);
          }

          return invoices.length;
        },
      );

      counts.paymentsSynced = await consumePages(
        (cursor) => this.provider.fetchPaymentsPage({ cursor, batchSize: this.batchSize }),
        async (payments) => {
          for (const payment of payments) {
            const customer = await this.repositories.customers.findByExternalId(
              payment.externalCustomerId,
            );
            const invoice = await this.repositories.invoices.findByExternalId(
              payment.externalInvoiceId,
            );

            if (!customer) {
              throw new Error(
                `Customer ${payment.externalCustomerId} missing for payment ${payment.externalId}`,
              );
            }

            if (!invoice) {
              throw new Error(
                `Invoice ${payment.externalInvoiceId} missing for payment ${payment.externalId}`,
              );
            }

            await this.repositories.payments.upsert(payment, customer.id, invoice.id);
          }

          return payments.length;
        },
      );

      await this.repositories.syncRuns.complete(syncRun.id, "completed", counts);
      return {
        ...syncRun,
        status: "completed",
        ...counts,
        completedAt: new Date(),
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown sync error";
      await this.repositories.syncRuns.complete(syncRun.id, "failed", counts, message);
      throw error;
    }
  }
}