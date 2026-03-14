export interface Customer {
  externalId: string;
  name: string;
  email?: string | null;
  phone?: string | null;
}

export interface PersistedCustomer extends Customer {
  id: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface Invoice {
  externalId: string;
  externalCustomerId: string;
  invoiceNumber: string;
  currency: string;
  issuedDate: string;
  dueDate: string;
  totalAmountCents: number;
  sourceStatus: string;
}

export interface PersistedInvoice extends Omit<Invoice, "externalCustomerId"> {
  id: number;
  customerId: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface Payment {
  externalId: string;
  externalCustomerId: string;
  externalInvoiceId: string;
  amountCents: number;
  currency: string;
  paidAt: string;
  paymentMethod?: string | null;
  reference?: string | null;
}

export interface PersistedPayment extends Omit<Payment, "externalCustomerId" | "externalInvoiceId"> {
  id: number;
  customerId: number;
  invoiceId: number;
  createdAt: Date;
  updatedAt: Date;
}

export type SyncRunStatus = "running" | "completed" | "failed";

export interface SyncRun {
  id: number;
  providerName: string;
  status: SyncRunStatus;
  customersSynced: number;
  invoicesSynced: number;
  paymentsSynced: number;
  errorMessage?: string | null;
  startedAt: Date;
  completedAt?: Date | null;
}

export interface InvoiceBalanceRecord {
  invoiceExternalId: string;
  invoiceNumber: string;
  customerExternalId: string;
  customerName: string;
  currency: string;
  issuedDate: string;
  dueDate: string;
  totalAmountCents: number;
  paidAmountCents: number;
  sourceStatus: string;
}

export interface MoneyBreakdown {
  currency: string;
  cents: number;
  value: string;
}

export interface CustomerReceivablesSummary {
  customerExternalId: string;
  customerName: string;
  outstandingBalance: MoneyBreakdown;
  overdueInvoiceCount: number;
  openInvoiceCount: number;
  overdueBalance: MoneyBreakdown;
}

export interface OverdueInvoiceSummary {
  invoiceExternalId: string;
  invoiceNumber: string;
  customerExternalId: string;
  customerName: string;
  dueDate: string;
  daysOverdue: number;
  outstandingBalance: MoneyBreakdown;
  sourceStatus: string;
}