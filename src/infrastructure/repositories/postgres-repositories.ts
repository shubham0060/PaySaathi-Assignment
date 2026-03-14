import type { QueryResultRow } from "pg";
import type {
  CustomerRepository,
  InvoiceRepository,
  PaymentRepository,
  SyncRunRepository,
} from "../../domain/repositories";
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
} from "../../domain/models";
import type { Queryable } from "../database/queryable";

interface CustomerRow extends QueryResultRow {
  id: number;
  external_id: string;
  name: string;
  email: string | null;
  phone: string | null;
  created_at: Date;
  updated_at: Date;
}

interface InvoiceRow extends QueryResultRow {
  id: number;
  external_id: string;
  customer_id: number;
  invoice_number: string;
  currency: string;
  issued_date: string;
  due_date: string;
  total_amount_cents: number;
  source_status: string;
  created_at: Date;
  updated_at: Date;
}

interface PaymentRow extends QueryResultRow {
  id: number;
  external_id: string;
  customer_id: number;
  invoice_id: number;
  amount_cents: number;
  currency: string;
  paid_at: Date;
  payment_method: string | null;
  reference: string | null;
  created_at: Date;
  updated_at: Date;
}

interface SyncRunRow extends QueryResultRow {
  id: number;
  provider_name: string;
  status: SyncRunStatus;
  customers_synced: number;
  invoices_synced: number;
  payments_synced: number;
  error_message: string | null;
  started_at: Date;
  completed_at: Date | null;
}

interface InvoiceBalanceRow extends QueryResultRow {
  invoice_ref: string;
  invoice_number: string;
  customer_ref: string;
  customer_name: string;
  invoice_currency: string;
  invoice_issued_date: string;
  invoice_due_date: string;
  invoice_total_amount_cents: number;
  invoice_paid_amount_cents: number;
  invoice_source_status: string;
}

function mapCustomer(row: CustomerRow): PersistedCustomer {
  return {
    id: row.id,
    externalId: row.external_id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapInvoice(row: InvoiceRow): PersistedInvoice {
  return {
    id: row.id,
    customerId: row.customer_id,
    externalId: row.external_id,
    invoiceNumber: row.invoice_number,
    currency: row.currency,
    issuedDate: row.issued_date,
    dueDate: row.due_date,
    totalAmountCents: row.total_amount_cents,
    sourceStatus: row.source_status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapPayment(row: PaymentRow): PersistedPayment {
  return {
    id: row.id,
    customerId: row.customer_id,
    invoiceId: row.invoice_id,
    externalId: row.external_id,
    amountCents: row.amount_cents,
    currency: row.currency,
    paidAt: row.paid_at.toISOString(),
    paymentMethod: row.payment_method,
    reference: row.reference,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapSyncRun(row: SyncRunRow): SyncRun {
  return {
    id: row.id,
    providerName: row.provider_name,
    status: row.status,
    customersSynced: row.customers_synced,
    invoicesSynced: row.invoices_synced,
    paymentsSynced: row.payments_synced,
    errorMessage: row.error_message,
    startedAt: row.started_at,
    completedAt: row.completed_at,
  };
}

export class PostgresCustomerRepository implements CustomerRepository {
  public constructor(private readonly db: Queryable) {}

  public async upsert(customer: Customer): Promise<PersistedCustomer> {
    const result = await this.db.query<CustomerRow>(
      `
        INSERT INTO customers (external_id, name, email, phone)
        VALUES ($1, $2, $3, $4)
        ON CONFLICT (external_id)
        DO UPDATE SET
          name = EXCLUDED.name,
          email = EXCLUDED.email,
          phone = EXCLUDED.phone,
          updated_at = NOW()
        RETURNING *
      `,
      [customer.externalId, customer.name, customer.email ?? null, customer.phone ?? null],
    );

    return mapCustomer(result.rows[0]);
  }

  public async findByExternalId(externalId: string): Promise<PersistedCustomer | null> {
    const result = await this.db.query<CustomerRow>(
      "SELECT * FROM customers WHERE external_id = $1 LIMIT 1",
      [externalId],
    );

    return result.rows[0] ? mapCustomer(result.rows[0]) : null;
  }

  public async listAll(): Promise<PersistedCustomer[]> {
    const result = await this.db.query<CustomerRow>(
      "SELECT * FROM customers ORDER BY name ASC",
    );
    return result.rows.map(mapCustomer);
  }
}

export class PostgresInvoiceRepository implements InvoiceRepository {
  public constructor(private readonly db: Queryable) {}

  public async upsert(invoice: Invoice, customerId: number): Promise<PersistedInvoice> {
    const result = await this.db.query<InvoiceRow>(
      `
        INSERT INTO invoices (
          external_id,
          customer_id,
          invoice_number,
          currency,
          issued_date,
          due_date,
          total_amount_cents,
          source_status
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        ON CONFLICT (external_id)
        DO UPDATE SET
          customer_id = EXCLUDED.customer_id,
          invoice_number = EXCLUDED.invoice_number,
          currency = EXCLUDED.currency,
          issued_date = EXCLUDED.issued_date,
          due_date = EXCLUDED.due_date,
          total_amount_cents = EXCLUDED.total_amount_cents,
          source_status = EXCLUDED.source_status,
          updated_at = NOW()
        RETURNING *
      `,
      [
        invoice.externalId,
        customerId,
        invoice.invoiceNumber,
        invoice.currency,
        invoice.issuedDate,
        invoice.dueDate,
        invoice.totalAmountCents,
        invoice.sourceStatus,
      ],
    );

    return mapInvoice(result.rows[0]);
  }

  public async findByExternalId(externalId: string): Promise<PersistedInvoice | null> {
    const result = await this.db.query<InvoiceRow>(
      "SELECT * FROM invoices WHERE external_id = $1 LIMIT 1",
      [externalId],
    );

    return result.rows[0] ? mapInvoice(result.rows[0]) : null;
  }

  public async listBalances(): Promise<InvoiceBalanceRecord[]> {
    const result = await this.db.query<InvoiceBalanceRow>(
      `
        WITH invoice_base AS (
          SELECT
            invoices.id AS invoice_id,
            invoices.external_id AS invoice_ref,
            invoices.invoice_number AS invoice_number,
            customers.external_id AS customer_ref,
            customers.name AS customer_name,
            invoices.currency AS invoice_currency,
            invoices.issued_date AS invoice_issued_date,
            invoices.due_date AS invoice_due_date,
            invoices.total_amount_cents AS invoice_total_amount_cents,
            invoices.source_status AS invoice_source_status
          FROM invoices
          INNER JOIN customers ON customers.id = invoices.customer_id
        )
        SELECT
          invoice_base.invoice_ref,
          invoice_base.invoice_number,
          invoice_base.customer_ref,
          invoice_base.customer_name,
          invoice_base.invoice_currency,
          invoice_base.invoice_issued_date,
          invoice_base.invoice_due_date,
          invoice_base.invoice_total_amount_cents,
          COALESCE(SUM(payments.amount_cents), 0)::INT AS invoice_paid_amount_cents,
          invoice_base.invoice_source_status
        FROM invoice_base
        LEFT JOIN payments ON payments.invoice_id = invoice_base.invoice_id
        GROUP BY
          invoice_base.invoice_id,
          invoice_base.invoice_ref,
          invoice_base.invoice_number,
          invoice_base.customer_ref,
          invoice_base.customer_name,
          invoice_base.invoice_currency,
          invoice_base.invoice_issued_date,
          invoice_base.invoice_due_date,
          invoice_base.invoice_total_amount_cents,
          invoice_base.invoice_source_status
        ORDER BY invoice_base.invoice_due_date ASC, invoice_base.invoice_number ASC
      `,
    );

    return result.rows.map((row) => ({
      invoiceExternalId: row.invoice_ref,
      invoiceNumber: row.invoice_number,
      customerExternalId: row.customer_ref,
      customerName: row.customer_name,
      currency: row.invoice_currency,
      issuedDate: row.invoice_issued_date,
      dueDate: row.invoice_due_date,
      totalAmountCents: row.invoice_total_amount_cents,
      paidAmountCents: row.invoice_paid_amount_cents,
      sourceStatus: row.invoice_source_status,
    }));
  }
}

export class PostgresPaymentRepository implements PaymentRepository {
  public constructor(private readonly db: Queryable) {}

  public async upsert(
    payment: Payment,
    customerId: number,
    invoiceId: number,
  ): Promise<PersistedPayment> {
    const result = await this.db.query<PaymentRow>(
      `
        INSERT INTO payments (
          external_id,
          customer_id,
          invoice_id,
          amount_cents,
          currency,
          paid_at,
          payment_method,
          reference
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        ON CONFLICT (external_id)
        DO UPDATE SET
          customer_id = EXCLUDED.customer_id,
          invoice_id = EXCLUDED.invoice_id,
          amount_cents = EXCLUDED.amount_cents,
          currency = EXCLUDED.currency,
          paid_at = EXCLUDED.paid_at,
          payment_method = EXCLUDED.payment_method,
          reference = EXCLUDED.reference,
          updated_at = NOW()
        RETURNING *
      `,
      [
        payment.externalId,
        customerId,
        invoiceId,
        payment.amountCents,
        payment.currency,
        payment.paidAt,
        payment.paymentMethod ?? null,
        payment.reference ?? null,
      ],
    );

    return mapPayment(result.rows[0]);
  }
}

export class PostgresSyncRunRepository implements SyncRunRepository {
  public constructor(private readonly db: Queryable) {}

  public async create(providerName: string): Promise<SyncRun> {
    const result = await this.db.query<SyncRunRow>(
      `
        INSERT INTO sync_runs (provider_name, status)
        VALUES ($1, 'running')
        RETURNING *
      `,
      [providerName],
    );

    return mapSyncRun(result.rows[0]);
  }

  public async complete(
    syncRunId: number,
    status: SyncRunStatus,
    counts: {
      customersSynced: number;
      invoicesSynced: number;
      paymentsSynced: number;
    },
    errorMessage?: string,
  ): Promise<void> {
    await this.db.query(
      `
        UPDATE sync_runs
        SET
          status = $2,
          customers_synced = $3,
          invoices_synced = $4,
          payments_synced = $5,
          error_message = $6,
          completed_at = NOW()
        WHERE id = $1
      `,
      [
        syncRunId,
        status,
        counts.customersSynced,
        counts.invoicesSynced,
        counts.paymentsSynced,
        errorMessage ?? null,
      ],
    );
  }

  public async listRecent(limit: number): Promise<SyncRun[]> {
    const result = await this.db.query<SyncRunRow>(
      "SELECT * FROM sync_runs ORDER BY started_at DESC LIMIT $1",
      [limit],
    );
    return result.rows.map(mapSyncRun);
  }
}