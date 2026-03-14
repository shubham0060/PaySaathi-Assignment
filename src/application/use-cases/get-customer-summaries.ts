import { buildCustomerReceivablesSummaries } from "../../domain/receivables";
import type { InvoiceRepository } from "../../domain/repositories";

export class GetCustomerSummariesUseCase {
  public constructor(private readonly invoices: InvoiceRepository) {}

  public async execute(asOfDate: Date): Promise<ReturnType<typeof buildCustomerReceivablesSummaries>> {
    const balances = await this.invoices.listBalances();
    return buildCustomerReceivablesSummaries(balances, asOfDate);
  }
}