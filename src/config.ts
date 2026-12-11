import "dotenv/config";
import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(3000),
  APP_ORIGIN: z.string().url(),
  DATABASE_URL: z.string().min(1),
  DATABASE_SSL: z.enum(["true", "false"]).default("false"),
  ADMIN_EMAIL: z.string().email(),
  ADMIN_PASSWORD_HASH: z.string().min(20),
  R2_ACCOUNT_ID: z.string().optional().default(""),
  R2_ACCESS_KEY_ID: z.string().optional().default(""),
  R2_SECRET_ACCESS_KEY: z.string().optional().default(""),
  R2_BUCKET_NAME: z.string().optional().default(""),
  R2_PUBLIC_BASE_URL: z.string().url().optional().or(z.literal("")).default("")
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error("Invalid environment configuration:", parsed.error.flatten().fieldErrors);
  throw new Error("Backend configuration is incomplete.");
}

export const config = {
  ...parsed.data,
  isProduction: parsed.data.NODE_ENV === "production",
  r2Enabled: Boolean(
    parsed.data.R2_ACCOUNT_ID &&
    parsed.data.R2_ACCESS_KEY_ID &&
    parsed.data.R2_SECRET_ACCESS_KEY &&
    parsed.data.R2_BUCKET_NAME &&
    parsed.data.R2_PUBLIC_BASE_URL
  )
};