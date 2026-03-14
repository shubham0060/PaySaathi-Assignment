import type {
  CustomerReceivablesSummary,
  InvoiceBalanceRecord,
  MoneyBreakdown,
  OverdueInvoiceSummary,
} from "./models";

function formatMoney(currency: string, cents: number): MoneyBreakdown {
  return {
    currency,
    cents,
    value: (cents / 100).toFixed(2),
  };
}

function daysBetween(startDate: Date, endDate: Date): number {
  const millisecondsPerDay = 1000 * 60 * 60 * 24;
  return Math.floor((endDate.getTime() - startDate.getTime()) / millisecondsPerDay);
}

export function buildCustomerReceivablesSummaries(
  balances: InvoiceBalanceRecord[],
  asOfDate: Date,
): CustomerReceivablesSummary[] {
  const grouped = new Map<string, CustomerReceivablesSummary>();

  for (const balance of balances) {
    const outstandingCents = Math.max(balance.totalAmountCents - balance.paidAmountCents, 0);
    const isOpen = outstandingCents > 0;
    const isOverdue = isOpen && new Date(balance.dueDate) < asOfDate;
    const existing = grouped.get(balance.customerExternalId) ?? {
      customerExternalId: balance.customerExternalId,
      customerName: balance.customerName,
      outstandingBalance: formatMoney(balance.currency, 0),
      overdueInvoiceCount: 0,
      openInvoiceCount: 0,
      overdueBalance: formatMoney(balance.currency, 0),
    };

    if (existing.outstandingBalance.currency !== balance.currency) {
      throw new Error(
        `Mixed currencies are not supported for customer ${balance.customerExternalId}`,
      );
    }

    existing.outstandingBalance = formatMoney(
      balance.currency,
      existing.outstandingBalance.cents + outstandingCents,
    );

    if (isOpen) {
      existing.openInvoiceCount += 1;
    }

    if (isOverdue) {
      existing.overdueInvoiceCount += 1;
      existing.overdueBalance = formatMoney(
        balance.currency,
        existing.overdueBalance.cents + outstandingCents,
      );
    }

    grouped.set(balance.customerExternalId, existing);
  }

  return [...grouped.values()].sort(
    (left, right) => right.outstandingBalance.cents - left.outstandingBalance.cents,
  );
}

export function buildOverdueInvoiceSummaries(
  balances: InvoiceBalanceRecord[],
  asOfDate: Date,
): OverdueInvoiceSummary[] {
  return balances
    .map((balance) => {
      const outstandingCents = Math.max(balance.totalAmountCents - balance.paidAmountCents, 0);
      const dueDate = new Date(balance.dueDate);

      if (outstandingCents <= 0 || dueDate >= asOfDate) {
        return null;
      }

      return {
        invoiceExternalId: balance.invoiceExternalId,
        invoiceNumber: balance.invoiceNumber,
        customerExternalId: balance.customerExternalId,
        customerName: balance.customerName,
        dueDate: balance.dueDate,
        daysOverdue: daysBetween(dueDate, asOfDate),
        outstandingBalance: formatMoney(balance.currency, outstandingCents),
        sourceStatus: balance.sourceStatus,
      } satisfies OverdueInvoiceSummary;
    })
    .filter((balance): balance is OverdueInvoiceSummary => balance !== null)
    .sort((left, right) => right.daysOverdue - left.daysOverdue);
}