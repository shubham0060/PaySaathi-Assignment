import Stripe from "stripe";
import type { Customer, Invoice, Payment } from "../../domain/models";
import type {
  ExternalAccountingProvider,
  PageRequest,
  PageResult,
} from "./external-accounting-provider";

function formatDateFromUnix(unixTimeSeconds: number): string {
  return new Date(unixTimeSeconds * 1000).toISOString().slice(0, 10);
}

function toId(value: string | Stripe.Customer | Stripe.Invoice | null): string | null {
  if (!value) {
    return null;
  }

  if (typeof value === "string") {
    return value;
  }

  return value.id;
}

export class StripeAccountingProvider implements ExternalAccountingProvider {
  public readonly name = "stripe";

  private readonly stripe: Stripe;
  private readonly metadataSource: string;

  public constructor(secretKey: string, metadataSource: string) {
    this.stripe = new Stripe(secretKey);
    this.metadataSource = metadataSource;
  }

  private matchesSource(metadata: Stripe.Metadata | null | undefined): boolean {
    return (metadata?.source ?? null) === this.metadataSource;
  }

  public async fetchCustomersPage(request: PageRequest): Promise<PageResult<Customer>> {
    const response = await this.stripe.customers.list({
      limit: Math.min(request.batchSize, 100),
      starting_after: request.cursor,
    });

    const items = response.data
      .filter((customer): customer is Stripe.Customer => !("deleted" in customer && customer.deleted))
      .filter((customer) => this.matchesSource(customer.metadata))
      .map((customer) => ({
        externalId: customer.id,
        name: customer.name ?? `Stripe customer ${customer.id}`,
        email: customer.email,
        phone: customer.phone,
      }));

    const nextCursor = response.has_more ? response.data[response.data.length - 1]?.id : undefined;
    return { items, nextCursor };
  }

  public async fetchInvoicesPage(request: PageRequest): Promise<PageResult<Invoice>> {
    const response = await this.stripe.invoices.list({
      limit: Math.min(request.batchSize, 100),
      starting_after: request.cursor,
    });

    const items: Invoice[] = [];
    for (const invoice of response.data) {
      if (!this.matchesSource(invoice.metadata)) {
        continue;
      }

      const customerId = toId(invoice.customer as string | Stripe.Customer | null);
      if (!customerId) {
        continue;
      }

      const issuedDate = formatDateFromUnix(invoice.created);
      const dueDate = invoice.due_date ? formatDateFromUnix(invoice.due_date) : issuedDate;

      items.push({
        externalId: invoice.id,
        externalCustomerId: customerId,
        invoiceNumber: invoice.number ?? invoice.id,
        currency: invoice.currency.toUpperCase(),
        issuedDate,
        dueDate,
        totalAmountCents: invoice.total,
        sourceStatus: invoice.status ?? "draft",
      });
    }

    const nextCursor = response.has_more ? response.data[response.data.length - 1]?.id : undefined;
    return { items, nextCursor };
  }

  public async fetchPaymentsPage(request: PageRequest): Promise<PageResult<Payment>> {
    const response = await this.stripe.invoices.list({
      status: "paid",
      limit: Math.min(request.batchSize, 100),
      starting_after: request.cursor,
    });

    const items: Payment[] = [];
    for (const invoice of response.data) {
      if (!this.matchesSource(invoice.metadata)) {
        continue;
      }

      const customerId = toId(invoice.customer as string | Stripe.Customer | null);
      if (!customerId) {
        continue;
      }

      const paidAmountCents =
        invoice.amount_paid > 0
          ? invoice.amount_paid
          : invoice.status === "paid"
            ? invoice.total
            : 0;

      if (paidAmountCents <= 0) {
        continue;
      }

      const paidAtUnix = invoice.status_transitions.paid_at ?? invoice.created;
      items.push({
        externalId: `stripe-payment-${invoice.id}`,
        externalCustomerId: customerId,
        externalInvoiceId: invoice.id,
        amountCents: paidAmountCents,
        currency: invoice.currency.toUpperCase(),
        paidAt: new Date(paidAtUnix * 1000).toISOString(),
        paymentMethod: "stripe_invoice",
        reference: invoice.number ?? invoice.id,
      });
    }

    const nextCursor = response.has_more ? response.data[response.data.length - 1]?.id : undefined;
    return { items, nextCursor };
  }
}