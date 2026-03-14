import { buildOverdueInvoiceSummaries } from "../../domain/receivables";
import type { InvoiceRepository } from "../../domain/repositories";

export class GetOverdueInvoicesUseCase {
  public constructor(private readonly invoices: InvoiceRepository) {}

  public async execute(asOfDate: Date): Promise<ReturnType<typeof buildOverdueInvoiceSummaries>> {
    const balances = await this.invoices.listBalances();
    return buildOverdueInvoiceSummaries(balances, asOfDate);
  }
}