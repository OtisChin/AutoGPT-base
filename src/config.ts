import "dotenv/config";
import path from "node:path";

export type AppConfig = {
  port: number;
  frontendOrigins: string[];
  databasePath: string;
  adminToken: string;
  sessionCookieName: string;
  sessionTtlDays: number;
  secureCookies: boolean;
  upstreamBaseUrl: string;
  upstreamAccessToken: string;
  pollIntervalMs: number;
  maxConcurrentUpstream: number;
};

function numberEnv(name: string, fallback: number) {
  const raw = process.env[name];
  if (!raw) return fallback;
  const value = Number(raw);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

export const config: AppConfig = {
  port: numberEnv("PORT", 4000),
  frontendOrigins: (
    process.env.FRONTEND_ORIGIN ??
    "http://localhost:3000,http://localhost:3001,http://localhost:3002,http://127.0.0.1:3000,http://127.0.0.1:3001,http://127.0.0.1:3002"
  )
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
  databasePath: path.resolve(
    process.env.DATABASE_PATH ?? path.join("data", "autogpt.sqlite"),
  ),
  adminToken: process.env.ADMIN_TOKEN ?? "",
  sessionCookieName: process.env.SESSION_COOKIE_NAME ?? "autogpt_session",
  sessionTtlDays: numberEnv("SESSION_TTL_DAYS", 30),
  secureCookies: process.env.SECURE_COOKIES === "true",
  upstreamBaseUrl:
    process.env.ICE_UPI_BASE_URL?.replace(/\/$/, "") ??
    "https://upi.iceaix.com",
  upstreamAccessToken: process.env.ICE_UPI_ACCESS_TOKEN ?? "",
  pollIntervalMs: numberEnv("POLL_INTERVAL_MS", 2500),
  maxConcurrentUpstream: numberEnv("MAX_CONCURRENT_UPSTREAM", 3),
};
