import Stripe from "stripe";
import { loadEnv } from "../src/config/env";

interface SeedPlan {
  index: number;
  amountCents: number;
  dueDate: Date;
  shouldMarkPaid: boolean;
}

function asUnixSeconds(date: Date): number {
  return Math.floor(date.getTime() / 1000);
}

function buildSeedPlan(): SeedPlan[] {
  const now = new Date();

  return Array.from({ length: 10 }, (_value, idx) => {
    const index = idx + 1;
    const dueDate = new Date(now);
    const dueOffsetDays = index % 2 === 0 ? 7 : -7;
    dueDate.setDate(now.getDate() + dueOffsetDays);

    return {
      index,
      amountCents: 25000 + index * 5000,
      dueDate,
      shouldMarkPaid: index % 3 === 0,
    };
  });
}

async function main(): Promise<void> {
  const env = loadEnv();

  if (!env.STRIPE_SECRET_KEY) {
    throw new Error("STRIPE_SECRET_KEY is required to seed Stripe data.");
  }

  const stripe = new Stripe(env.STRIPE_SECRET_KEY);
  const metadataSource = env.STRIPE_METADATA_SOURCE;
  const plans = buildSeedPlan();
  let createdCount = 0;

  for (const plan of plans) {
    try {
      const customer = await stripe.customers.create({
        name: `PaySaathi Demo Customer ${String(plan.index).padStart(2, "0")}`,
        email: `paysaathi.demo.${plan.index}@example.com`,
        metadata: {
          source: metadataSource,
        },
      });

      let invoice: Stripe.Invoice;

      try {
        invoice = await stripe.invoices.create({
          customer: customer.id,
          collection_method: "send_invoice",
          due_date: asUnixSeconds(plan.dueDate),
          auto_advance: false,
          metadata: {
            source: metadataSource,
          },
        });
      } catch {
        const fallbackDueDate = new Date();
        fallbackDueDate.setDate(fallbackDueDate.getDate() + 7);

        invoice = await stripe.invoices.create({
          customer: customer.id,
          collection_method: "send_invoice",
          due_date: asUnixSeconds(fallbackDueDate),
          auto_advance: false,
          metadata: {
            source: metadataSource,
          },
        });
      }

      await stripe.invoiceItems.create({
        customer: customer.id,
        invoice: invoice.id,
        currency: "usd",
        amount: plan.amountCents,
        description: `Receivables seed item ${plan.index}`,
      });

      const finalized = await stripe.invoices.finalizeInvoice(invoice.id);

      if (plan.shouldMarkPaid) {
        try {
          await stripe.invoices.pay(finalized.id, {
            paid_out_of_band: true,
          });
        } catch (error) {
          if (!(error instanceof Stripe.errors.StripeInvalidRequestError) || !error.message.includes("already paid")) {
            throw error;
          }
        }
      }

      createdCount += 1;
      console.log(
        `Seeded ${customer.id} with invoice ${finalized.id} (paid=${plan.shouldMarkPaid})`,
      );
    } catch (error) {
      console.error(
        `Failed to seed customer ${plan.index}: ${error instanceof Error ? error.message : "Unknown error"}`,
      );
    }
  }

  console.log(`Stripe seed complete. Successfully created ${createdCount} customer records.`);
}

void main();