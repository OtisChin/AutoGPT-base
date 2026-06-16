import { Router } from "express";
import { z } from "zod";
import {
  destroySession,
  getUserFromRequest,
  logLogout,
  loginUser,
  registerUser,
} from "./auth.js";
import {
  getCdkMappingByPublic,
  markCdkInvalid,
  normalizePublicCdk,
  PUBLIC_CDK_PATTERN,
} from "./cdk-store.js";
import { subscribe } from "./events.js";
import {
  createJob,
  getItem,
  getJob,
  getLatestJob,
  listJobs,
  serializeJob,
} from "./store.js";
import type { AuthUser } from "./types.js";
import { getPendingQueue, UpstreamError, verifyCdk } from "./upstream.js";
import { recheckItem, resubmitItem, retryItem, startJob } from "./worker.js";

const router = Router();

const redeemSchema = z.object({
  idempotencyKey: z.string().min(8),
  items: z
    .array(
      z.object({
        cdk: z
          .string()
          .trim()
          .regex(PUBLIC_CDK_PATTERN, "CDK 格式不正确"),
        accessToken: z.string().min(20),
      }),
    )
    .min(1)
    .max(10),
});

const validateCdksSchema = z.object({
  cdks: z.array(z.string().trim().min(4).max(128)).min(1).max(10),
});

const registerSchema = z.object({
  displayName: z.string().trim().min(1).max(80),
  email: z.string().trim().email().max(254),
  password: z.string().min(8).max(128),
});

const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128),
});

const resubmitSchema = z.object({
  accessToken: z.string().min(20),
});

function requireUser(request: Parameters<typeof getUserFromRequest>[0]) {
  return getUserFromRequest(request);
}

function publicUser(user: AuthUser) {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
  };
}

router.get("/healthz", (_request, response) => {
  response.json({ ok: true });
});

router.post("/auth/register", async (request, response, next) => {
  try {
    const payload = registerSchema.parse(request.body);
    const user = await registerUser(
      payload.email,
      payload.displayName,
      payload.password,
      request,
      response,
    );
    if (!user) throw new Error("注册后无法读取用户");
    response.status(201).json({ user: publicUser(user) });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes("UNIQUE constraint failed: users.email")
    ) {
      response.status(409).json({
        code: "EMAIL_EXISTS",
        message: "该邮箱已注册",
      });
      return;
    }
    next(error);
  }
});

router.post("/auth/login", async (request, response, next) => {
  try {
    const payload = loginSchema.parse(request.body);
    const user = await loginUser(
      payload.email,
      payload.password,
      request,
      response,
    );
    if (!user) {
      response.status(401).json({
        code: "INVALID_CREDENTIALS",
        message: "邮箱或密码不正确",
      });
      return;
    }
    response.json({ user: publicUser(user) });
  } catch (error) {
    next(error);
  }
});

router.get("/auth/me", (request, response) => {
  const user = requireUser(request);
  if (!user) {
    response.status(401).json({ code: "UNAUTHORIZED", message: "请先登录" });
    return;
  }
  response.json({ user: publicUser(user) });
});

router.post("/auth/logout", (request, response) => {
  const user = requireUser(request);
  logLogout(user, request);
  destroySession(request, response);
  response.status(204).end();
});

router.post("/redeem/validate-cdks", async (request, response, next) => {
  try {
    const user = requireUser(request);
    if (!user) {
      response.status(401).json({ code: "UNAUTHORIZED", message: "请先登录" });
      return;
    }

    const payload = validateCdksSchema.parse(request.body);
    const results = [];

    for (const inputCdk of payload.cdks) {
      const cdk = normalizePublicCdk(inputCdk);
      if (!PUBLIC_CDK_PATTERN.test(cdk)) {
        results.push({
          cdk,
          valid: false,
          message: "CDK 格式应为 CRUSH-PLUS-UPI-XXXXXXXXX",
        });
        continue;
      }
      const mapping = getCdkMappingByPublic(cdk);
      if (!mapping) {
        results.push({ cdk, valid: false, message: "CDK 不存在" });
        continue;
      }
      if (mapping.status !== "available") {
        results.push({ cdk, valid: false, message: "CDK 已被使用或不可用" });
        continue;
      }
      try {
        await verifyCdk(mapping.upstream_cdk);
        results.push({ cdk, valid: true });
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "CDK 校验失败";
        if (
          error instanceof UpstreamError &&
          (error.status === 400 || error.status === 422)
        ) {
          markCdkInvalid(mapping.id, message);
        }
        results.push({
          cdk,
          valid: false,
          message:
            error instanceof UpstreamError && error.status
              ? message
              : "CDK 校验失败，请稍后重试",
        });
      }
    }

    response.json({ results });
  } catch (error) {
    next(error);
  }
});

router.post("/redeem", (request, response, next) => {
  try {
    const user = requireUser(request);
    if (!user) {
      response.status(401).json({ code: "UNAUTHORIZED", message: "请先登录" });
      return;
    }
    const payload = redeemSchema.parse(request.body);
    const headerKey = request.header("Idempotency-Key");
    const idempotencyKey = headerKey || payload.idempotencyKey;
    const { job, created } = createJob(user.id, idempotencyKey, payload.items);
    if (created) startJob(job, payload.items);
    response.status(202).json({
      jobId: job.id,
      status: job.status,
      acceptedAt: job.acceptedAt,
      items: job.items,
    });
  } catch (error) {
    next(error);
  }
});

router.get("/redeem/records", (request, response) => {
  const user = requireUser(request);
  if (!user) {
    response.status(401).json({ code: "UNAUTHORIZED", message: "请先登录" });
    return;
  }
  response.json({
    records: listJobs(user.id).map((job) => ({
      id: job.id,
      status: job.status,
      itemCount: job.items.length,
      createdAt: job.acceptedAt,
      updatedAt: job.updatedAt,
    })),
  });
});

router.get("/redeem/latest", (request, response) => {
  const user = requireUser(request);
  if (!user) {
    response.status(401).json({ code: "UNAUTHORIZED", message: "请先登录" });
    return;
  }
  const job = getLatestJob(user.id);
  if (!job) {
    response.status(404).json({ code: "JOB_NOT_FOUND", message: "暂无兑换任务" });
    return;
  }
  response.json(serializeJob(job));
});

router.get("/redeem/:jobId", (request, response) => {
  const user = requireUser(request);
  if (!user) {
    response.status(401).json({ code: "UNAUTHORIZED", message: "请先登录" });
    return;
  }
  const job = getJob(request.params.jobId, user.id);
  if (!job) {
    response.status(404).json({ code: "JOB_NOT_FOUND", message: "任务不存在" });
    return;
  }
  response.json(serializeJob(job));
});

router.get("/redeem/:jobId/events", (request, response) => {
  const user = requireUser(request);
  if (!user) {
    response.status(401).json({ code: "UNAUTHORIZED", message: "请先登录" });
    return;
  }
  const job = getJob(request.params.jobId, user.id);
  if (!job) {
    response.status(404).json({ code: "JOB_NOT_FOUND", message: "任务不存在" });
    return;
  }

  response.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
  });
  response.write(`event: job\ndata: ${JSON.stringify(serializeJob(job))}\n\n`);
  subscribe(job.id, response);
});

router.post("/redeem/:jobId/items/:itemId/recheck", async (request, response, next) => {
  try {
    const user = requireUser(request);
    if (!user) {
      response.status(401).json({ code: "UNAUTHORIZED", message: "请先登录" });
      return;
    }
    const job = getJob(request.params.jobId, user.id);
    if (!job) {
      response.status(404).json({ code: "JOB_NOT_FOUND", message: "任务不存在" });
      return;
    }
    const item = getItem(request.params.jobId, request.params.itemId);
    if (!item) {
      response.status(404).json({ code: "ITEM_NOT_FOUND", message: "任务项不存在" });
      return;
    }
    await recheckItem(request.params.jobId, request.params.itemId);
    const updated = getJob(request.params.jobId, user.id);
    response.json(serializeJob(updated ?? job));
  } catch (error) {
    next(error);
  }
});

router.post("/redeem/:jobId/items/:itemId/retry", async (request, response, next) => {
  try {
    const user = requireUser(request);
    if (!user) {
      response.status(401).json({ code: "UNAUTHORIZED", message: "请先登录" });
      return;
    }
    const job = getJob(request.params.jobId, user.id);
    if (!job) {
      response.status(404).json({ code: "JOB_NOT_FOUND", message: "任务不存在" });
      return;
    }
    const item = getItem(request.params.jobId, request.params.itemId);
    if (!item) {
      response.status(404).json({ code: "ITEM_NOT_FOUND", message: "任务项不存在" });
      return;
    }
    await retryItem(request.params.jobId, request.params.itemId);
    const updated = getJob(request.params.jobId, user.id);
    response.json(serializeJob(updated ?? job));
  } catch (error) {
    next(error);
  }
});

router.post("/redeem/:jobId/items/:itemId/resubmit", async (request, response, next) => {
  try {
    const user = requireUser(request);
    if (!user) {
      response.status(401).json({ code: "UNAUTHORIZED", message: "请先登录" });
      return;
    }
    const job = getJob(request.params.jobId, user.id);
    if (!job) {
      response.status(404).json({ code: "JOB_NOT_FOUND", message: "任务不存在" });
      return;
    }
    const item = getItem(request.params.jobId, request.params.itemId);
    if (!item) {
      response.status(404).json({ code: "ITEM_NOT_FOUND", message: "任务项不存在" });
      return;
    }
    const payload = resubmitSchema.parse(request.body);
    await resubmitItem(
      request.params.jobId,
      request.params.itemId,
      payload.accessToken,
    );
    const updated = getJob(request.params.jobId, user.id);
    response.json(serializeJob(updated ?? job));
  } catch (error) {
    next(error);
  }
});

router.get("/upstream/queue", async (_request, response, next) => {
  try {
    response.json(await getPendingQueue());
  } catch (error) {
    next(error);
  }
});

export { router };
