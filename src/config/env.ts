import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_PORT: z.coerce.number().int().positive().default(3000),
  APP_HOST: z.string().min(1).default("0.0.0.0"),
  DATABASE_URL: z.string().min(1),
  SYNC_BATCH_SIZE: z.coerce.number().int().positive().default(50),
  DEFAULT_PROVIDER: z.enum(["mock", "stripe"]).default("mock"),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_METADATA_SOURCE: z.string().min(1).default("paysaathi-seed"),
});

export type AppEnv = z.infer<typeof envSchema>;

export function loadEnv(): AppEnv {
  return envSchema.parse(process.env);
}