import { createHash, randomBytes } from "node:crypto";
import type { FastifyReply, FastifyRequest } from "fastify";
import { db } from "./db.js";
import { config } from "./config.js";

const COOKIE_NAME = "greener_admin_session";
const SESSION_TTL_HOURS = 12;

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function assertSameOrigin(request: FastifyRequest): void {
  const origin = request.headers.origin;
  if (!origin || origin !== config.APP_ORIGIN) {
    const error = new Error("Request origin is not allowed.") as Error & { statusCode: number };
    error.statusCode = 403;
    throw error;
  }
}

export function setSessionCookie(reply: FastifyReply, token: string): void {
  reply.setCookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: "strict",
    path: "/",
    maxAge: SESSION_TTL_HOURS * 60 * 60
  });
}

export function clearSessionCookie(reply: FastifyReply): void {
  reply.clearCookie(COOKIE_NAME, { path: "/", sameSite: "strict", secure: config.isProduction });
}

export async function createSession(email: string): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  await db.query(
    `INSERT INTO admin_sessions (token_hash, email, expires_at)
     VALUES ($1, $2, NOW() + INTERVAL '${SESSION_TTL_HOURS} hours')`,
    [hashToken(token), email]
  );
  return token;
}

export async function getSession(request: FastifyRequest): Promise<{ id: string; email: string } | null> {
  const token = request.cookies[COOKIE_NAME];
  if (!token) return null;

  const result = await db.query(
    `UPDATE admin_sessions
     SET last_seen_at = NOW()
     WHERE token_hash = $1 AND expires_at > NOW()
     RETURNING id, email`,
    [hashToken(token)]
  );

  return result.rows[0] ?? null;
}

export async function requireAdmin(request: FastifyRequest): Promise<void> {
  const session = await getSession(request);
  if (!session) {
    const error = new Error("Authentication required.") as Error & { statusCode: number };
    error.statusCode = 401;
    throw error;
  }
  request.admin = session;
}

export async function revokeSession(request: FastifyRequest): Promise<void> {
  const token = request.cookies[COOKIE_NAME];
  if (token) {
    await db.query("DELETE FROM admin_sessions WHERE token_hash = $1", [hashToken(token)]);
  }
}

declare module "fastify" {
  interface FastifyRequest {
    admin?: { id: string; email: string };
  }
}