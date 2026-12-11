import Fastify, { type RawServerDefault } from "fastify";
import fastifyStatic from "@fastify/static";
import { join } from "node:path";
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
  deleteManagedImage,
  isAllowedImageType,
  isManagedMediaKey,
  MAX_IMAGE_BYTES,
  verifyUploadedImage,
  isAllowedPublicMediaUrl
} from "./storage.js";
import { emptySiteContent, siteContentSchema } from "./content-schema.js";
import { enquiryStatusSchema, publicEnquirySchema } from "./enquiry-schema.js";

const app = Fastify<RawServerDefault>({
  logger: true,
  bodyLimit: 1_100_000,
  trustProxy: config.isProduction
});

const loginSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(1).max(200)
}).strict();
const contentUpdateSchema = z.object({
  expectedVersion: z.number().int().positive(),
  content: siteContentSchema
}).strict();
const publishSchema = z.object({
  expectedVersion: z.number().int().positive()
}).strict();
const uploadSchema = z.object({
  originalName: z.string().min(1).max(180),
  contentType: z.string().min(1).max(100),
  sizeBytes: z.number().int().positive().max(MAX_IMAGE_BYTES)
}).strict();
const completeUploadSchema = z.object({
  key: z.string().min(1).max(300),
  publicUrl: z.string().url(),
  originalName: z.string().min(1).max(180),
  contentType: z.string().min(1).max(100),
  sizeBytes: z.number().int().positive().max(MAX_IMAGE_BYTES)
}).strict();
const mediaIdSchema = z.object({ id: z.string().uuid() });

const adminPreHandler = async (request: Parameters<typeof requireAdmin>[0]) => {
  await requireAdmin(request);
};
const sameOriginAdminPreHandler = async (request: Parameters<typeof requireAdmin>[0]) => {
  assertSameOrigin(request);
  await requireAdmin(request);
};

await app.register(cookie);
await app.register(helmet, {
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      imgSrc: ["'self'", "https:", "data:"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
      frameSrc: ["'self'", "https://www.google.com/maps/", "https://maps.google.com/"],
      scriptSrc: ["'self'"],
      connectSrc: [
        "'self'",
        ...(config.r2Enabled ? ["https://" + config.R2_ACCOUNT_ID + ".r2.cloudflarestorage.com"] : [])
      ],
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

// Admin responses contain private drafts and session state; prevent browser and proxy caching.
app.addHook("onSend", async (request, reply, payload) => {
  if (request.url.startsWith("/api/admin/")) {
    reply.header("Cache-Control", "private, no-store");
    reply.header("Pragma", "no-cache");
  }
  return payload;
});

app.get("/health", async (_request, reply) => {
  await db.query("SELECT 1");
  return reply.send({ status: "ok", service: "greener-events-garden-api" });
});

app.get("/api/public/content", async (request, reply) => {
  const result = await db.query(
    "SELECT published_content, published_at FROM site_content WHERE id = 1"
  );
  const storedContent = result.rows[0]?.published_content;
  if (!storedContent || Object.keys(storedContent).length === 0) {
    return reply.send({
      content: emptySiteContent,
      publishedAt: result.rows[0]?.published_at ?? null
    });
  }

  const validatedContent = siteContentSchema.safeParse(storedContent);
  if (!validatedContent.success) {
    request.log.error({ issues: validatedContent.error.issues }, "Published website content failed validation");
    return reply.code(503).send({ error: "Published website content is temporarily unavailable." });
  }

  return reply.send({
    content: validatedContent.data,
    publishedAt: result.rows[0]?.published_at ?? null
  });
});

app.post("/api/admin/login", {
  config: { rateLimit: { max: 5, timeWindow: "15 minutes" } }
}, async (request, reply) => {
  assertSameOrigin(request);
  const parsed = loginSchema.safeParse(request.body);
  if (!parsed.success) return reply.code(400).send({ error: "Enter a valid email address and password." });

  const emailMatches = parsed.data.email.toLowerCase() === config.ADMIN_EMAIL;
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
  preHandler: sameOriginAdminPreHandler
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
  preHandler: adminPreHandler
}, async (request, reply) => {
  const result = await db.query(
    "SELECT draft_content, version, updated_at, published_at FROM site_content WHERE id = 1"
  );
  const row = result.rows[0];
  const storedDraft = row?.draft_content && Object.keys(row.draft_content).length > 0
    ? row.draft_content
    : emptySiteContent;
  const validatedDraft = siteContentSchema.safeParse(storedDraft);
  if (!validatedDraft.success) {
    request.log.error({ issues: validatedDraft.error.issues }, "Saved draft content failed validation");
    return reply.code(503).send({ error: "Saved draft content is temporarily unavailable." });
  }

  return reply.send({
    content: validatedDraft.data,
    version: row?.version ?? 1,
    updatedAt: row?.updated_at ?? null,
    publishedAt: row?.published_at ?? null
  });
});

app.put("/api/admin/content", {
  preHandler: sameOriginAdminPreHandler
}, async (request, reply) => {
  const parsed = contentUpdateSchema.safeParse(request.body);
  if (!parsed.success) {
    return reply.code(400).send({
      error: "Website content is invalid. Check the fields and try again.",
      details: parsed.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message
      }))
    });
  }

  const serialized = JSON.stringify(parsed.data.content);
  if (Buffer.byteLength(serialized, "utf8") > 1_000_000) {
    return reply.code(413).send({ error: "Website content exceeds the 1 MB limit." });
  }

  const saved = await db.query(
    `UPDATE site_content
     SET draft_content = $1::jsonb,
         version = version + 1, updated_at = NOW()
     WHERE id = 1 AND version = $2
     RETURNING draft_content, version, updated_at, published_at`,
    [serialized, parsed.data.expectedVersion]
  );

  if (!saved.rowCount) {
    const current = await db.query("SELECT version FROM site_content WHERE id = 1");
    return reply.code(409).send({
      error: "This draft has changed since you opened it. Reload before saving to avoid overwriting newer work.",
      currentVersion: current.rows[0]?.version ?? null
    });
  }

  return reply.send({
    content: saved.rows[0].draft_content,
    version: saved.rows[0].version,
    updatedAt: saved.rows[0].updated_at,
    publishedAt: saved.rows[0].published_at
  });
});

app.post("/api/admin/content/publish", {
  preHandler: sameOriginAdminPreHandler
}, async (request, reply) => {
  const parsed = publishSchema.safeParse(request.body);
  if (!parsed.success) return reply.code(400).send({ error: "A valid draft version is required." });

  const currentDraft = await db.query(
    "SELECT draft_content, version FROM site_content WHERE id = 1"
  );
  const draftRow = currentDraft.rows[0];
  if (!draftRow || draftRow.version !== parsed.data.expectedVersion) {
    return reply.code(409).send({
      error: "The draft changed before it could be published. Reload and review the latest version.",
      currentVersion: draftRow?.version ?? null
    });
  }

  const validatedDraft = siteContentSchema.safeParse(draftRow.draft_content);
  if (!validatedDraft.success) {
    return reply.code(422).send({
      error: "The saved draft is not ready to publish. Review and save the required content first.",
      details: validatedDraft.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message
      }))
    });
  }

  const published = await db.query(
    `UPDATE site_content
     SET published_content = $1::jsonb,
         published_at = NOW(),
         published_by = $2
     WHERE id = 1 AND version = $3
     RETURNING version, published_at`,
    [JSON.stringify(validatedDraft.data), request.admin?.email ?? config.ADMIN_EMAIL, parsed.data.expectedVersion]
  );

  if (!published.rowCount) {
    const latest = await db.query("SELECT version FROM site_content WHERE id = 1");
    return reply.code(409).send({
      error: "The draft changed before it could be published. Reload and review the latest version.",
      currentVersion: latest.rows[0]?.version ?? null
    });
  }

  return reply.send({
    published: true,
    version: published.rows[0].version,
    publishedAt: published.rows[0].published_at
  });
});


const enquiryIdSchema = z.object({ id: z.string().uuid() }).strict();
const enquiryListQuerySchema = z.object({
  status: z.enum(["new", "contacted", "booked", "declined", "archived"]).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50)
}).strict();

// Public event enquiries: same-origin only, tightly rate limited, validated and stored privately.
app.post("/api/public/enquiries", {
  config: { rateLimit: { max: 3, timeWindow: "15 minutes" } }
}, async (request, reply) => {
  assertSameOrigin(request);
  const parsed = publicEnquirySchema.safeParse(request.body);
  if (!parsed.success) {
    return reply.code(400).send({
      error: "Please check the required fields and try again.",
      details: parsed.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message
      }))
    });
  }

  // Honeypot field is hidden from real visitors. Silently accept automated spam without storing it.
  if (parsed.data.website) return reply.code(202).send({ received: true });

  const data = parsed.data;
  const inserted = await db.query(
    `INSERT INTO event_enquiries
      (name, email, phone, event_type, event_date, guest_count, message)
     VALUES ($1, $2, $3, $4, NULLIF($5, '')::date, NULLIF($6::text, '')::integer, $7)
     RETURNING id, created_at`,
    [
      data.name,
      data.email.toLowerCase(),
      data.phone,
      data.eventType,
      data.eventDate,
      data.guestCount,
      data.message
    ]
  );
  return reply.code(201).send({ received: true, id: inserted.rows[0].id });
});

app.get("/api/admin/enquiries", {
  preHandler: adminPreHandler
}, async (request, reply) => {
  const parsed = enquiryListQuerySchema.safeParse(request.query);
  if (!parsed.success) return reply.code(400).send({ error: "Invalid enquiry filters." });
  const result = await db.query(
    `SELECT id, name, email, phone, event_type, event_date, guest_count,
            message, status, created_at, updated_at
     FROM event_enquiries
     WHERE ($1::text IS NULL OR status = $1)
     ORDER BY created_at DESC
     LIMIT $2`,
    [parsed.data.status ?? null, parsed.data.limit]
  );
  return reply.send({ enquiries: result.rows });
});

app.patch("/api/admin/enquiries/:id", {
  preHandler: sameOriginAdminPreHandler
}, async (request, reply) => {
  const id = enquiryIdSchema.safeParse(request.params);
  const body = enquiryStatusSchema.safeParse(request.body);
  if (!id.success || !body.success) {
    return reply.code(400).send({ error: "A valid enquiry ID and status are required." });
  }
  const result = await db.query(
    `UPDATE event_enquiries
     SET status = $1, updated_at = NOW()
     WHERE id = $2
     RETURNING id, status, updated_at`,
    [body.data.status, id.data.id]
  );
  if (!result.rowCount) return reply.code(404).send({ error: "Enquiry not found." });
  return reply.send({ enquiry: result.rows[0] });
});

app.post("/api/admin/media/upload-url", {
  preHandler: sameOriginAdminPreHandler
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
  preHandler: sameOriginAdminPreHandler
}, async (request, reply) => {
  const parsed = completeUploadSchema.safeParse(request.body);
  if (!parsed.success) return reply.code(400).send({ error: "Invalid media details." });
  const data = parsed.data;
  const expectedExtension = new Map([
    ["image/jpeg", ".jpg"],
    ["image/png", ".png"],
    ["image/webp", ".webp"],
    ["image/avif", ".avif"]
  ]).get(data.contentType);

  if (
    !config.r2Enabled ||
    !isManagedMediaKey(data.key) ||
    !expectedExtension ||
    !data.key.endsWith(expectedExtension) ||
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
  preHandler: adminPreHandler
}, async (_request, reply) => {
  const result = await db.query(
    `SELECT id, object_key, public_url, original_name, content_type, size_bytes, created_at
     FROM media_assets ORDER BY created_at DESC LIMIT 200`
  );
  return reply.send({ assets: result.rows });
});

app.delete("/api/admin/media/:id", {
  preHandler: sameOriginAdminPreHandler
}, async (request, reply) => {
  const parsed = mediaIdSchema.safeParse(request.params);
  if (!parsed.success) return reply.code(400).send({ error: "Invalid media identifier." });

  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const found = await client.query(
      "SELECT id, object_key, public_url FROM media_assets WHERE id = $1 FOR UPDATE",
      [parsed.data.id]
    );
    const asset = found.rows[0];
    if (!asset) {
      await client.query("ROLLBACK");
      return reply.code(404).send({ error: "Media asset was not found." });
    }

    // Lock the content row so a concurrent save cannot add a reference after this check.
    await client.query("SELECT id FROM site_content WHERE id = 1 FOR UPDATE");
    const referenced = await client.query(
      `SELECT
         position($1 in draft_content::text) > 0
         OR position($1 in published_content::text) > 0 AS in_use
       FROM site_content WHERE id = 1`,
      [asset.public_url]
    );
    if (referenced.rows[0]?.in_use) {
      await client.query("ROLLBACK");
      return reply.code(409).send({
        error: "This image is currently used by website content. Replace or remove those references before deleting it."
      });
    }

    if (!isManagedMediaKey(asset.object_key)) {
      await client.query("ROLLBACK");
      return reply.code(400).send({ error: "This media object is outside the managed storage area." });
    }

    // Keep the content-row lock while deleting the object to prevent a new reference racing this check.
    await deleteManagedImage(asset.object_key);
    await client.query("DELETE FROM media_assets WHERE id = $1", [asset.id]);
    await client.query("COMMIT");
    return reply.send({ deleted: true, id: asset.id });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
});

app.get("/", async (_request, reply) => reply.sendFile("index.html"));
app.get("/admin", async (_request, reply) => reply.sendFile("admin/index.html"));
app.get("/admin/", async (_request, reply) => reply.sendFile("admin/index.html"));
await app.register(fastifyStatic, {
  root: join(process.cwd(), "dist", "public"),
  prefix: "/",
  maxAge: config.isProduction ? "1h" : 0,
  immutable: false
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