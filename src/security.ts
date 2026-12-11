import { createHash, randomBytes } from "node:crypto";
import type { FastifyReply, FastifyRequest } from "fastify";
import { db } from "./db.js";
import { config } from "./config.js";

const SESSION_COOKIE_NAME = "greener_admin_session";
const SESSION_TTL_HOURS = 12;
const ALLOWED_ORIGIN = new URL(config.APP_ORIGIN).origin;

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function assertSameOrigin(request: FastifyRequest): void {
  const requestOrigin = request.headers.origin;
  if (!requestOrigin || requestOrigin !== ALLOWED_ORIGIN) {
    const error = new Error("This request did not come from the website origin.") as Error & { statusCode: number };
    error.statusCode = 403;
    throw error;
  }
}

export function setSessionCookie(reply: FastifyReply, token: string): void {
  reply.setCookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: "strict",
    path: "/",
    maxAge: SESSION_TTL_HOURS * 60 * 60
  });
}

export function clearSessionCookie(reply: FastifyReply): void {
  reply.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: "strict",
    path: "/"
  });
}

export async function createSession(email: string): Promise<string> {
  const sessionToken = randomBytes(32).toString("base64url");
  await db.query("DELETE FROM admin_sessions WHERE expires_at <= NOW()");
  await db.query(
    `INSERT INTO admin_sessions (token_hash, email, expires_at)
     VALUES ($1, $2, NOW() + INTERVAL '${SESSION_TTL_HOURS} hours')`,
    [hashToken(sessionToken), email]
  );
  return sessionToken;
}

export async function getSession(
  request: FastifyRequest
): Promise<{ id: string; email: string } | null> {
  const sessionToken = request.cookies[SESSION_COOKIE_NAME];
  if (!sessionToken) return null;

  const result = await db.query(
    `UPDATE admin_sessions
     SET last_seen_at = NOW()
     WHERE token_hash = $1 AND expires_at > NOW()
     RETURNING id, email`,
    [hashToken(sessionToken)]
  );

  return result.rows[0] ?? null;
}

export async function requireAdmin(request: FastifyRequest): Promise<void> {
  const activeSession = await getSession(request);
  if (!activeSession) {
    const error = new Error("Your session has expired. Please sign in again.") as Error & { statusCode: number };
    error.statusCode = 401;
    throw error;
  }
  request.admin = activeSession;
}

export async function revokeSession(request: FastifyRequest): Promise<void> {
  const sessionToken = request.cookies[SESSION_COOKIE_NAME];
  if (!sessionToken) return;

  await db.query(
    "DELETE FROM admin_sessions WHERE token_hash = $1",
    [hashToken(sessionToken)]
  );
}

declare module "fastify" {
  interface FastifyRequest {
    admin?: { id: string; email: string };
  }
}