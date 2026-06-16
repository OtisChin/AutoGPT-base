import { createHash, timingSafeEqual } from "node:crypto";
import { NextFunction, Request, Response, Router } from "express";
import { z } from "zod";
import { adminPageHtml } from "./admin-page.js";
import {
  getCdkStats,
  importUpstreamCdks,
  listCdkMappings,
} from "./cdk-store.js";
import { config } from "./config.js";
import { db } from "./database.js";

const adminRouter = Router();
const importCdksSchema = z.object({
  cdks: z.string().min(1).max(500_000),
});

function tokenDigest(value: string) {
  return createHash("sha256").update(value).digest();
}

function isAdminTokenValid(value: string | undefined) {
  if (!config.adminToken) return false;
  if (!value) return false;
  const expected = tokenDigest(config.adminToken);
  const actual = tokenDigest(value);
  return timingSafeEqual(expected, actual);
}

function requireAdmin(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  if (!config.adminToken) {
    response.status(503).json({
      code: "ADMIN_NOT_CONFIGURED",
      message: "请先配置 ADMIN_TOKEN",
    });
    return;
  }

  if (!isAdminTokenValid(request.header("x-admin-token"))) {
    response.status(401).json({
      code: "UNAUTHORIZED",
      message: "管理员令牌不正确",
    });
    return;
  }

  next();
}

adminRouter.get("/admin", (_request, response) => {
  response.type("html").send(adminPageHtml);
});

adminRouter.get("/admin/api/dashboard", requireAdmin, (_request, response) => {
  const cdkStats = getCdkStats();
  const overview = {
    users: (db.prepare("SELECT COUNT(*) AS count FROM users").get() as { count: number })
      .count,
    jobs: (db.prepare("SELECT COUNT(*) AS count FROM redeem_jobs").get() as {
      count: number;
    }).count,
    items: (db.prepare("SELECT COUNT(*) AS count FROM redeem_items").get() as {
      count: number;
    }).count,
    succeededItems: (
      db
        .prepare("SELECT COUNT(*) AS count FROM redeem_items WHERE status = 'succeeded'")
        .get() as { count: number }
    ).count,
    activeSessions: (
      db
        .prepare("SELECT COUNT(*) AS count FROM sessions WHERE expires_at > ?")
        .get(new Date().toISOString()) as { count: number }
    ).count,
    cdkTotal: cdkStats.total,
    cdkAvailable: cdkStats.available,
    cdkReserved: cdkStats.reserved,
    cdkUsed: cdkStats.used,
    cdkInvalid: cdkStats.invalid,
  };

  const users = db
    .prepare(
      `SELECT
         users.id,
         users.email,
         users.display_name AS displayName,
         users.created_at AS createdAt,
         users.last_login_at AS lastLoginAt,
         COUNT(redeem_jobs.id) AS jobCount
       FROM users
       LEFT JOIN redeem_jobs ON redeem_jobs.user_id = users.id
       GROUP BY users.id
       ORDER BY users.created_at DESC
       LIMIT 200`,
    )
    .all();

  const jobs = db
    .prepare(
      `SELECT
         redeem_jobs.id,
         redeem_jobs.user_id AS userId,
         redeem_jobs.idempotency_key AS idempotencyKey,
         redeem_jobs.status,
         redeem_jobs.accepted_at AS acceptedAt,
         redeem_jobs.updated_at AS updatedAt,
         users.email AS userEmail,
         users.display_name AS displayName
       FROM redeem_jobs
       JOIN users ON users.id = redeem_jobs.user_id
       ORDER BY redeem_jobs.updated_at DESC
       LIMIT 100`,
    )
    .all() as Array<{ id: string } & Record<string, unknown>>;

  const getItems = db.prepare(
    `SELECT
       id,
       cdk,
       token_tail AS tokenTail,
       upstream_order_id AS upstreamOrderId,
       status,
       plan,
       message,
       error,
       created_at AS createdAt,
       updated_at AS updatedAt
     FROM redeem_items
     WHERE job_id = ?
     ORDER BY created_at ASC`,
  );

  const jobsWithItems = jobs.map((job) => ({
    ...job,
    items: getItems.all(job.id),
  }));

  const authEvents = db
    .prepare(
      `SELECT
         id,
         user_id AS userId,
         email,
         event_type AS eventType,
         success,
         ip_address AS ipAddress,
         user_agent AS userAgent,
         created_at AS createdAt
       FROM auth_events
       ORDER BY created_at DESC
       LIMIT 200`,
    )
    .all()
    .map((event) => ({
      ...(event as Record<string, unknown>),
      success: Boolean((event as { success: number }).success),
    }));

  response.json({
    overview,
    cdkStats,
    users,
    jobs: jobsWithItems,
    authEvents,
  });
});

adminRouter.get("/admin/api/cdks", requireAdmin, (request, response) => {
  const status =
    typeof request.query.status === "string" ? request.query.status : undefined;
  const q = typeof request.query.q === "string" ? request.query.q : undefined;
  const limit =
    typeof request.query.limit === "string"
      ? Number.parseInt(request.query.limit, 10)
      : undefined;
  const offset =
    typeof request.query.offset === "string"
      ? Number.parseInt(request.query.offset, 10)
      : undefined;

  response.json({
    stats: getCdkStats(),
    ...listCdkMappings({ status, q, limit, offset }),
  });
});

adminRouter.post("/admin/api/cdks/import", requireAdmin, (request, response) => {
  const payload = importCdksSchema.parse(request.body);
  const result = importUpstreamCdks(payload.cdks);
  response.status(201).json({
    ...result,
    stats: getCdkStats(),
  });
});

export { adminRouter };
