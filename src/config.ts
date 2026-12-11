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
}).superRefine((value, context) => {
  const r2Values = [
    value.R2_ACCOUNT_ID,
    value.R2_ACCESS_KEY_ID,
    value.R2_SECRET_ACCESS_KEY,
    value.R2_BUCKET_NAME,
    value.R2_PUBLIC_BASE_URL
  ];
  const configuredR2Values = r2Values.filter(Boolean).length;
  if (configuredR2Values !== 0 && configuredR2Values !== r2Values.length) {
    context.addIssue({
      code: "custom",
      path: ["R2_PUBLIC_BASE_URL"],
      message: "Configure all Cloudflare R2 settings together, or leave all of them empty."
    });
  }

  try {
    const origin = new URL(value.APP_ORIGIN);
    if (origin.origin !== value.APP_ORIGIN.replace(/\/$/, "")) {
      context.addIssue({
        code: "custom",
        path: ["APP_ORIGIN"],
        message: "APP_ORIGIN must be an origin only, without a path."
      });
    }
    if (value.NODE_ENV === "production" && origin.protocol !== "https:") {
      context.addIssue({
        code: "custom",
        path: ["APP_ORIGIN"],
        message: "Production APP_ORIGIN must use HTTPS."
      });
    }
  } catch {
    // The URL schema reports malformed origins.
  }

  if (value.R2_PUBLIC_BASE_URL && !value.R2_PUBLIC_BASE_URL.startsWith("https://")) {
    context.addIssue({
      code: "custom",
      path: ["R2_PUBLIC_BASE_URL"],
      message: "The public media base URL must use HTTPS."
    });
  }
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error("Invalid environment configuration:", parsed.error.flatten().fieldErrors);
  throw new Error("Backend configuration is incomplete.");
}

export const config = {
  ...parsed.data,
  APP_ORIGIN: new URL(parsed.data.APP_ORIGIN).origin,
  ADMIN_EMAIL: parsed.data.ADMIN_EMAIL.toLowerCase(),
  isProduction: parsed.data.NODE_ENV === "production",
  r2Enabled: Boolean(
    parsed.data.R2_ACCOUNT_ID &&
    parsed.data.R2_ACCESS_KEY_ID &&
    parsed.data.R2_SECRET_ACCESS_KEY &&
    parsed.data.R2_BUCKET_NAME &&
    parsed.data.R2_PUBLIC_BASE_URL
  )
};