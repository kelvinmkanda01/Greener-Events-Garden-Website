import Fastify, { type RawServerDefault } from "fastify";
import cookie from "@fastify/cookie";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import argon2 from "argon2";
import { z } from "zod";
import { config } from "./config.js";
import { db, runMigrations, closeDatabase } from "./db.js";
import {
  assertSameOrigin,
  clearSessionCookie,
  createSession,
  getSession,
  requireAdmin,
  revokeSession,
  setSessionCookie
} from "./security.js";
import {
  createImageUploadUrl,
  isAllowedImageType,
  isManagedMediaKey,
  MAX_IMAGE_BYTES,
  verifyUploadedImage,
  isAllowedPublicMediaUrl
} from "./storage.js";

const app = Fastify<RawServerDefault>({
  logger: true,
  bodyLimit: 1_100_000,
  trustProxy: config.isProduction
});

const loginSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(1).max(200)
});
const contentSchema = z.record(z.string(), z.unknown());
const uploadSchema = z.object({
  originalName: z.string().min(1).max(180),
  contentType: z.string().min(1).max(100),
  sizeBytes: z.number().int().positive().max(MAX_IMAGE_BYTES)
});
const completeUploadSchema = z.object({
  key: z.string().min(1).max(300),
  publicUrl: z.string().url(),
  originalName: z.string().min(1).max(180),
  contentType: z.string().min(1).max(100),
  sizeBytes: z.number().int().positive().max(MAX_IMAGE_BYTES)
});

await app.register(cookie);
await app.register(helmet, {
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      imgSrc: ["'self'", "https:", "data:"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      connectSrc: ["'self'"],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"]
    }
  },
  crossOriginResourcePolicy: { policy: "cross-origin" }
});
await app.register(rateLimit, {
  global: true,
  max: 120,
  timeWindow: "1 minute"
});

app.setErrorHandler((error, request, reply) => {
  request.log.error({ err: error }, "Request failed");
  const status = (error as Error & { statusCode?: number }).statusCode ?? 500;
  reply.status(status).send({
    error: status >= 500 ? "Internal server error" : (error instanceof Error ? error.message : "Request failed")
  });
});

app.get("/health", async (_request, reply) => {
  await db.query("SELECT 1");
  return reply.send({ status: "ok", service: "greener-events-garden-api" });
});

app.get("/api/public/content", async (_request, reply) => {
  const result = await db.query(
    "SELECT content, updated_at FROM site_content WHERE id = 1"
  );
  return reply.send({
    content: result.rows[0]?.content ?? {},
    updatedAt: result.rows[0]?.updated_at ?? null
  });
});

app.post("/api/admin/login", {
  config: { rateLimit: { max: 5, timeWindow: "15 minutes" } }
}, async (request, reply) => {
  assertSameOrigin(request);
  const parsed = loginSchema.safeParse(request.body);
  if (!parsed.success) return reply.code(400).send({ error: "Invalid login details." });

  const emailMatches = parsed.data.email.toLowerCase() === config.ADMIN_EMAIL.toLowerCase();
  const passwordMatches = await argon2.verify(
    config.ADMIN_PASSWORD_HASH,
    parsed.data.password
  ).catch(() => false);

  if (!emailMatches || !passwordMatches) {
    return reply.code(401).send({ error: "Email or password is incorrect." });
  }

  const token = await createSession(config.ADMIN_EMAIL);
  setSessionCookie(reply, token);
  return reply.send({ authenticated: true, email: config.ADMIN_EMAIL });
});

app.post("/api/admin/logout", {
  preHandler: async (request) => {
    assertSameOrigin(request);
    await requireAdmin(request);
  }
}, async (request, reply) => {
  await revokeSession(request);
  clearSessionCookie(reply);
  return reply.send({ authenticated: false });
});

app.get("/api/admin/session", async (request, reply) => {
  const session = await getSession(request);
  if (!session) return reply.code(401).send({ authenticated: false });
  return reply.send({ authenticated: true, email: session.email });
});

app.get("/api/admin/content", {
  preHandler: requireAdmin
}, async (_request, reply) => {
  const result = await db.query(
    "SELECT content, updated_at FROM site_content WHERE id = 1"
  );
  return reply.send({
    content: result.rows[0]?.content ?? {},
    updatedAt: result.rows[0]?.updated_at ?? null
  });
});

app.put("/api/admin/content", {
  preHandler: async (request) => {
    assertSameOrigin(request);
    await requireAdmin(request);
  }
}, async (request, reply) => {
  const parsed = contentSchema.safeParse(request.body);
  if (!parsed.success) return reply.code(400).send({ error: "Content must be a JSON object." });

  const serialized = JSON.stringify(parsed.data);
  if (Buffer.byteLength(serialized, "utf8") > 1_000_000) {
    return reply.code(413).send({ error: "Website content exceeds the 1 MB limit." });
  }

  const result = await db.query(
    `UPDATE site_content
     SET content = $1::jsonb, updated_at = NOW()
     WHERE id = 1
     RETURNING content, updated_at`,
    [serialized]
  );
  return reply.send({
    content: result.rows[0].content,
    updatedAt: result.rows[0].updated_at
  });
});

app.post("/api/admin/media/upload-url", {
  preHandler: async (request) => {
    assertSameOrigin(request);
    await requireAdmin(request);
  }
}, async (request, reply) => {
  const parsed = uploadSchema.safeParse(request.body);
  if (!parsed.success || !isAllowedImageType(parsed.data.contentType)) {
    return reply.code(400).send({ error: "Only JPEG, PNG, WebP or AVIF images up to 10 MB are accepted." });
  }
  const result = await createImageUploadUrl(
    parsed.data.originalName,
    parsed.data.contentType,
    parsed.data.sizeBytes
  );
  return reply.send(result);
});

app.post("/api/admin/media/complete", {
  preHandler: async (request) => {
    assertSameOrigin(request);
    await requireAdmin(request);
  }
}, async (request, reply) => {
  const parsed = completeUploadSchema.safeParse(request.body);
  if (!parsed.success) return reply.code(400).send({ error: "Invalid media details." });
  const data = parsed.data;

  if (
    !config.r2Enabled ||
    !isManagedMediaKey(data.key) ||
    !isAllowedImageType(data.contentType) ||
    !isAllowedPublicMediaUrl(data.publicUrl)
  ) {
    return reply.code(400).send({ error: "Media object is not from the configured storage location." });
  }

  const verified = await verifyUploadedImage(data.key, data.contentType, data.sizeBytes);
  if (!verified) {
    return reply.code(400).send({ error: "The uploaded file could not be verified in media storage." });
  }

  const result = await db.query(
    `INSERT INTO media_assets
       (object_key, public_url, original_name, content_type, size_bytes)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (object_key) DO UPDATE SET
       public_url = EXCLUDED.public_url,
       original_name = EXCLUDED.original_name,
       content_type = EXCLUDED.content_type,
       size_bytes = EXCLUDED.size_bytes
     RETURNING id, object_key, public_url, original_name, content_type, size_bytes, created_at`,
    [data.key, data.publicUrl, data.originalName, data.contentType, data.sizeBytes]
  );
  return reply.code(201).send({ asset: result.rows[0] });
});

app.get("/api/admin/media", {
  preHandler: requireAdmin
}, async (_request, reply) => {
  const result = await db.query(
    `SELECT id, object_key, public_url, original_name, content_type, size_bytes, created_at
     FROM media_assets ORDER BY created_at DESC LIMIT 200`
  );
  return reply.send({ assets: result.rows });
});

app.addHook("onReady", async () => {
  await db.query("DELETE FROM admin_sessions WHERE expires_at <= NOW()");
});

const shutdown = async () => {
  await app.close();
  await closeDatabase();
};
process.on("SIGTERM", () => void shutdown());
process.on("SIGINT", () => void shutdown());

try {
  await runMigrations();
  await app.listen({ port: config.PORT, host: "0.0.0.0" });
} catch (error) {
  app.log.error(error);
  await closeDatabase();
  process.exit(1);
}