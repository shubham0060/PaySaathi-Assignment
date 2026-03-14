import type { Customer, Invoice, Payment } from "../../domain/models";

export interface PageRequest {
  cursor?: string;
  batchSize: number;
}

export interface PageResult<TItem> {
  items: TItem[];
  nextCursor?: string;
}

export interface ExternalAccountingProvider {
  readonly name: string;
  fetchCustomersPage(request: PageRequest): Promise<PageResult<Customer>>;
  fetchInvoicesPage(request: PageRequest): Promise<PageResult<Invoice>>;
  fetchPaymentsPage(request: PageRequest): Promise<PageResult<Payment>>;
}