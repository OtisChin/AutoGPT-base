import {
  createHash,
  randomBytes,
  randomUUID,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
import type { Request, Response } from "express";
import { config } from "./config.js";
import { db } from "./database.js";
import type { AuthUser } from "./types.js";

const scryptAsync = promisify(scrypt);
const passwordKeyLength = 64;

type UserRow = {
  id: string;
  email: string;
  display_name: string | null;
  password_hash: string;
  password_salt: string;
  created_at: string;
  last_login_at: string | null;
};

function now() {
  return new Date().toISOString();
}

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function toAuthUser(row: UserRow): AuthUser {
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name ?? undefined,
    createdAt: row.created_at,
    lastLoginAt: row.last_login_at ?? undefined,
  };
}

async function hashPassword(password: string, salt = randomBytes(16).toString("base64")) {
  const derived = (await scryptAsync(password, salt, passwordKeyLength)) as Buffer;
  return {
    hash: derived.toString("base64"),
    salt,
  };
}

async function verifyPassword(password: string, row: UserRow) {
  const { hash } = await hashPassword(password, row.password_salt);
  const expected = Buffer.from(row.password_hash, "base64");
  const actual = Buffer.from(hash, "base64");
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("base64url");
}

function requestIp(request: Request) {
  return request.ip || request.socket.remoteAddress || "";
}

function requestUserAgent(request: Request) {
  return request.header("user-agent") ?? "";
}

function recordAuthEvent(
  email: string,
  eventType: string,
  success: boolean,
  request: Request,
  userId?: string,
) {
  db.prepare(
    `INSERT INTO auth_events
      (id, user_id, email, event_type, success, ip_address, user_agent, created_at)
     VALUES
      (@id, @userId, @email, @eventType, @success, @ipAddress, @userAgent, @createdAt)`,
  ).run({
    id: randomUUID(),
    userId: userId ?? null,
    email,
    eventType,
    success: success ? 1 : 0,
    ipAddress: requestIp(request),
    userAgent: requestUserAgent(request),
    createdAt: now(),
  });
}

function sessionExpiry() {
  const expires = new Date();
  expires.setDate(expires.getDate() + config.sessionTtlDays);
  return expires;
}

function cookieParts(maxAgeSeconds: number) {
  const parts = [
    `${config.sessionCookieName}=`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (config.secureCookies) parts.push("Secure");
  return parts;
}

function setSessionCookie(response: Response, token: string) {
  const maxAgeSeconds = config.sessionTtlDays * 24 * 60 * 60;
  const parts = cookieParts(maxAgeSeconds);
  parts[0] = `${config.sessionCookieName}=${encodeURIComponent(token)}`;
  response.setHeader("Set-Cookie", parts.join("; "));
}

export function clearSessionCookie(response: Response) {
  response.setHeader("Set-Cookie", cookieParts(0).join("; "));
}

export function parseCookies(header: string | undefined) {
  const cookies = new Map<string, string>();
  if (!header) return cookies;
  for (const pair of header.split(";")) {
    const index = pair.indexOf("=");
    if (index === -1) continue;
    const key = pair.slice(0, index).trim();
    const value = pair.slice(index + 1).trim();
    cookies.set(key, decodeURIComponent(value));
  }
  return cookies;
}

export async function registerUser(
  emailInput: string,
  displayNameInput: string,
  password: string,
  request: Request,
  response: Response,
) {
  const email = normalizeEmail(emailInput);
  const timestamp = now();
  const passwordData = await hashPassword(password);
  const user = {
    id: randomUUID(),
    email,
    displayName: displayNameInput.trim() || null,
    passwordHash: passwordData.hash,
    passwordSalt: passwordData.salt,
    timestamp,
  };

  try {
    db.prepare(
      `INSERT INTO users
        (id, email, display_name, password_hash, password_salt, created_at, updated_at)
       VALUES
        (@id, @email, @displayName, @passwordHash, @passwordSalt, @timestamp, @timestamp)`,
    ).run(user);
  } catch (error) {
    recordAuthEvent(email, "register", false, request);
    throw error;
  }

  recordAuthEvent(email, "register", true, request, user.id);
  return createSession(user.id, request, response);
}

export async function loginUser(
  emailInput: string,
  password: string,
  request: Request,
  response: Response,
) {
  const email = normalizeEmail(emailInput);
  const row = db
    .prepare("SELECT * FROM users WHERE email = ? AND is_active = 1")
    .get(email) as UserRow | undefined;

  if (!row || !(await verifyPassword(password, row))) {
    recordAuthEvent(email, "login", false, request, row?.id);
    return null;
  }

  db.prepare(
    `UPDATE users
     SET last_login_at = @now,
         last_login_ip = @ipAddress,
         last_login_user_agent = @userAgent,
         updated_at = @now
     WHERE id = @userId`,
  ).run({
    now: now(),
    ipAddress: requestIp(request),
    userAgent: requestUserAgent(request),
    userId: row.id,
  });
  recordAuthEvent(email, "login", true, request, row.id);
  return createSession(row.id, request, response);
}

export function createSession(userId: string, request: Request, response: Response) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = sessionExpiry().toISOString();
  const timestamp = now();
  db.prepare(
    `INSERT INTO sessions
      (token_hash, user_id, created_at, expires_at, last_seen_at, ip_address, user_agent)
     VALUES
      (@tokenHash, @userId, @createdAt, @expiresAt, @lastSeenAt, @ipAddress, @userAgent)`,
  ).run({
    tokenHash: hashToken(token),
    userId,
    createdAt: timestamp,
    expiresAt,
    lastSeenAt: timestamp,
    ipAddress: requestIp(request),
    userAgent: requestUserAgent(request),
  });
  setSessionCookie(response, token);
  return getUserById(userId);
}

export function getUserById(userId: string) {
  const row = db.prepare("SELECT * FROM users WHERE id = ?").get(userId) as
    | UserRow
    | undefined;
  return row ? toAuthUser(row) : null;
}

export function getUserFromRequest(request: Request) {
  const token = parseCookies(request.header("cookie")).get(config.sessionCookieName);
  if (!token) return null;
  const session = db
    .prepare(
      `SELECT user_id
       FROM sessions
       WHERE token_hash = ? AND expires_at > ?`,
    )
    .get(hashToken(token), now()) as { user_id: string } | undefined;
  if (!session) return null;
  db.prepare("UPDATE sessions SET last_seen_at = ? WHERE token_hash = ?").run(
    now(),
    hashToken(token),
  );
  return getUserById(session.user_id);
}

export function destroySession(request: Request, response: Response) {
  const token = parseCookies(request.header("cookie")).get(config.sessionCookieName);
  if (token) {
    db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashToken(token));
  }
  clearSessionCookie(response);
}

export function logLogout(user: AuthUser | null, request: Request) {
  if (!user) return;
  recordAuthEvent(user.email, "logout", true, request, user.id);
}
