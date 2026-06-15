import { randomUUID } from "node:crypto";
import { db } from "./database.js";
import type {
  ItemStatus,
  RedeemItemInput,
  RedeemItemRecord,
  RedeemJobRecord,
} from "./types.js";
import { aggregateJobStatus } from "./status.js";

type JobRow = {
  id: string;
  user_id: string;
  idempotency_key: string;
  status: RedeemJobRecord["status"];
  accepted_at: string;
  updated_at: string;
};

type ItemRow = {
  id: string;
  job_id: string;
  cdk: string;
  token_tail: string;
  upstream_order_id: string | null;
  status: ItemStatus;
  plan: string | null;
  message: string | null;
  error: string | null;
  created_at: string;
  updated_at: string;
};

export type UpdateItemPatch = {
  status?: RedeemItemRecord["status"];
  tokenTail?: string;
  upstreamOrderId?: string | null;
  plan?: string | null;
  message?: string | null;
  error?: string | null;
};

function now() {
  return new Date().toISOString();
}

function tokenTail(token: string) {
  return token.slice(-6);
}

function mapItem(row: ItemRow): RedeemItemRecord {
  return {
    id: row.id,
    cdk: row.cdk,
    tokenTail: row.token_tail,
    upstreamOrderId: row.upstream_order_id ?? undefined,
    status: row.status,
    plan: row.plan ?? undefined,
    message: row.message ?? undefined,
    error: row.error ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapJob(row: JobRow, items: RedeemItemRecord[]): RedeemJobRecord {
  return {
    id: row.id,
    userId: row.user_id,
    idempotencyKey: row.idempotency_key,
    status: row.status,
    acceptedAt: row.accepted_at,
    updatedAt: row.updated_at,
    items,
  };
}

function getItems(jobId: string) {
  const rows = db
    .prepare("SELECT * FROM redeem_items WHERE job_id = ? ORDER BY created_at ASC")
    .all(jobId) as ItemRow[];
  return rows.map(mapItem);
}

export function createJob(
  userId: string,
  idempotencyKey: string,
  items: RedeemItemInput[],
): { job: RedeemJobRecord; created: boolean } {
  const existing = db
    .prepare(
      "SELECT * FROM redeem_jobs WHERE user_id = ? AND idempotency_key = ?",
    )
    .get(userId, idempotencyKey) as JobRow | undefined;
  if (existing) return { job: mapJob(existing, getItems(existing.id)), created: false };

  const timestamp = now();
  const jobId = randomUUID();

  const insertJob = db.prepare(
    `INSERT INTO redeem_jobs
      (id, user_id, idempotency_key, status, accepted_at, updated_at)
     VALUES
      (@id, @userId, @idempotencyKey, @status, @acceptedAt, @updatedAt)`,
  );
  const insertItem = db.prepare(
    `INSERT INTO redeem_items
      (id, job_id, cdk, token_tail, status, created_at, updated_at)
     VALUES
      (@id, @jobId, @cdk, @tokenTail, @status, @createdAt, @updatedAt)`,
  );

  db.transaction(() => {
    insertJob.run({
      id: jobId,
      userId,
      idempotencyKey,
      status: "queued",
      acceptedAt: timestamp,
      updatedAt: timestamp,
    });
    for (const item of items) {
      insertItem.run({
        id: randomUUID(),
        jobId,
        cdk: item.cdk,
        tokenTail: tokenTail(item.accessToken),
        status: "queued",
        createdAt: timestamp,
        updatedAt: timestamp,
      });
    }
  })();

  const job = getJob(jobId);
  if (!job) throw new Error("任务创建失败");
  return { job, created: true };
}

export function getJob(jobId: string, userId?: string) {
  const row = userId
    ? (db
        .prepare("SELECT * FROM redeem_jobs WHERE id = ? AND user_id = ?")
        .get(jobId, userId) as JobRow | undefined)
    : (db.prepare("SELECT * FROM redeem_jobs WHERE id = ?").get(jobId) as
        | JobRow
        | undefined);
  return row ? mapJob(row, getItems(row.id)) : null;
}

export function listJobs(userId?: string) {
  const rows = userId
    ? (db
        .prepare("SELECT * FROM redeem_jobs WHERE user_id = ? ORDER BY accepted_at DESC")
        .all(userId) as JobRow[])
    : (db
        .prepare("SELECT * FROM redeem_jobs ORDER BY accepted_at DESC")
        .all() as JobRow[]);
  return rows.map((row) => mapJob(row, getItems(row.id)));
}

export function getLatestJob(userId: string) {
  const row = db
    .prepare(
      "SELECT * FROM redeem_jobs WHERE user_id = ? ORDER BY updated_at DESC LIMIT 1",
    )
    .get(userId) as JobRow | undefined;
  return row ? mapJob(row, getItems(row.id)) : null;
}

export function updateItem(
  jobId: string,
  itemId: string,
  patch: UpdateItemPatch,
) {
  const existing = db
    .prepare("SELECT * FROM redeem_items WHERE id = ? AND job_id = ?")
    .get(itemId, jobId) as ItemRow | undefined;
  if (!existing) return null;

  const next = {
    status: patch.status ?? existing.status,
    tokenTail: patch.tokenTail ?? existing.token_tail,
    upstreamOrderId: Object.hasOwn(patch, "upstreamOrderId")
      ? patch.upstreamOrderId
      : existing.upstream_order_id,
    plan: Object.hasOwn(patch, "plan") ? patch.plan : existing.plan,
    message: Object.hasOwn(patch, "message") ? patch.message : existing.message,
    error: Object.hasOwn(patch, "error") ? patch.error : existing.error,
    updatedAt: now(),
    itemId,
    jobId,
  };

  db.prepare(
    `UPDATE redeem_items
     SET status = @status,
         token_tail = @tokenTail,
         upstream_order_id = @upstreamOrderId,
         plan = @plan,
         message = @message,
         error = @error,
         updated_at = @updatedAt
     WHERE id = @itemId AND job_id = @jobId`,
  ).run(next);
  setJobStatus(jobId);
  return getItem(jobId, itemId);
}

export function setJobStatus(jobId: string, status?: RedeemJobRecord["status"]) {
  const job = getJob(jobId);
  if (!job) return null;
  const nextStatus = status ?? aggregateJobStatus(job);
  db.prepare("UPDATE redeem_jobs SET status = ?, updated_at = ? WHERE id = ?").run(
    nextStatus,
    now(),
    jobId,
  );
  return getJob(jobId);
}

export function getItem(jobId: string, itemId: string) {
  const row = db
    .prepare("SELECT * FROM redeem_items WHERE id = ? AND job_id = ?")
    .get(itemId, jobId) as ItemRow | undefined;
  return row ? mapItem(row) : null;
}

export function serializeJob(job: RedeemJobRecord) {
  return {
    ...job,
    items: job.items.map((item) => ({ ...item })),
  };
}

export function terminalStatus(status: ItemStatus) {
  return ["succeeded", "failed", "expired", "cdk_invalid"].includes(status);
}
