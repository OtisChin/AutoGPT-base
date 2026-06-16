import { randomBytes, randomUUID } from "node:crypto";
import { db } from "./database.js";

export type CdkStatus = "available" | "reserved" | "used" | "invalid" | "disabled";

export type CdkMappingRow = {
  id: string;
  public_cdk: string;
  upstream_cdk: string;
  status: CdkStatus;
  reserved_by_user_id: string | null;
  redeem_item_id: string | null;
  last_error: string | null;
  imported_at: string;
  reserved_at: string | null;
  used_at: string | null;
  updated_at: string;
};

export const PUBLIC_CDK_PATTERN = /^CRUSH-PLUS-UPI-[A-Z0-9]{9}$/i;
export const UPSTREAM_CDK_PATTERN =
  /^UPI-PLUS-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/i;

const PUBLIC_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const ALLOWED_STATUSES = new Set<CdkStatus>([
  "available",
  "reserved",
  "used",
  "invalid",
  "disabled",
]);

function now() {
  return new Date().toISOString();
}

export function normalizePublicCdk(value: string) {
  return value.trim().toUpperCase();
}

export function normalizeUpstreamCdk(value: string) {
  return value.trim().toUpperCase();
}

export function parseCdkLines(value: string) {
  const seen = new Set<string>();
  const items: string[] = [];
  for (const raw of value.split(/[\s,;，；]+/)) {
    const cdk = normalizeUpstreamCdk(raw);
    if (!cdk || seen.has(cdk)) continue;
    seen.add(cdk);
    items.push(cdk);
  }
  return items;
}

function randomPublicSuffix() {
  const bytes = randomBytes(9);
  let suffix = "";
  for (const byte of bytes) {
    suffix += PUBLIC_ALPHABET[byte % PUBLIC_ALPHABET.length];
  }
  return suffix;
}

function generatePublicCdk() {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const publicCdk = `CRUSH-PLUS-UPI-${randomPublicSuffix()}`;
    const existing = db
      .prepare("SELECT id FROM cdk_mappings WHERE public_cdk = ?")
      .get(publicCdk);
    if (!existing) return publicCdk;
  }
  throw new Error("生成新 CDK 失败，请重试");
}

export function getCdkMappingByPublic(publicCdk: string) {
  return db
    .prepare("SELECT * FROM cdk_mappings WHERE public_cdk = ?")
    .get(normalizePublicCdk(publicCdk)) as CdkMappingRow | undefined;
}

export function markCdkInvalid(mappingId: string, error: string) {
  db.prepare(
    `UPDATE cdk_mappings
     SET status = 'invalid',
         last_error = ?,
         updated_at = ?
     WHERE id = ? AND status = 'available'`,
  ).run(error, now(), mappingId);
}

export function syncCdkUsageForItem(
  itemId: string,
  status: string,
  error?: string | null,
) {
  const timestamp = now();
  if (status === "succeeded") {
    db.prepare(
      `UPDATE cdk_mappings
       SET status = 'used',
           used_at = COALESCE(used_at, ?),
           last_error = NULL,
           updated_at = ?
       WHERE redeem_item_id = ?`,
    ).run(timestamp, timestamp, itemId);
    return;
  }

  if (status === "cdk_invalid") {
    db.prepare(
      `UPDATE cdk_mappings
       SET status = 'invalid',
           last_error = ?,
           updated_at = ?
       WHERE redeem_item_id = ?`,
    ).run(error ?? "CDK 校验失败", timestamp, itemId);
    return;
  }

  if (status === "failed" || status === "expired") {
    db.prepare(
      `UPDATE cdk_mappings
       SET last_error = ?,
           updated_at = ?
       WHERE redeem_item_id = ?`,
    ).run(error ?? null, timestamp, itemId);
  }
}

export function importUpstreamCdks(input: string) {
  const parsedCdks = parseCdkLines(input);
  const upstreamCdks = parsedCdks.filter((cdk) => UPSTREAM_CDK_PATTERN.test(cdk));
  const invalid = parsedCdks.filter((cdk) => !UPSTREAM_CDK_PATTERN.test(cdk));
  const timestamp = now();
  const insert = db.prepare(
    `INSERT INTO cdk_mappings
      (id, public_cdk, upstream_cdk, status, imported_at, updated_at)
     VALUES
      (@id, @publicCdk, @upstreamCdk, 'available', @timestamp, @timestamp)`,
  );
  const findByUpstream = db.prepare(
    "SELECT public_cdk AS publicCdk, upstream_cdk AS upstreamCdk, status FROM cdk_mappings WHERE upstream_cdk = ?",
  );
  const imported: Array<{ upstreamCdk: string; publicCdk: string }> = [];
  const skipped: Array<{ upstreamCdk: string; publicCdk?: string; status?: string }> = [];

  db.transaction(() => {
    for (const upstreamCdk of upstreamCdks) {
      const existing = findByUpstream.get(upstreamCdk) as
        | { publicCdk: string; upstreamCdk: string; status: string }
        | undefined;
      if (existing) {
        skipped.push({
          upstreamCdk,
          publicCdk: existing.publicCdk,
          status: existing.status,
        });
        continue;
      }

      const publicCdk = generatePublicCdk();
      insert.run({
        id: randomUUID(),
        publicCdk,
        upstreamCdk,
        timestamp,
      });
      imported.push({ upstreamCdk, publicCdk });
    }
  })();

  return {
    total: parsedCdks.length,
    imported,
    skipped,
    invalid,
  };
}

export function getCdkStats() {
  const rows = db
    .prepare("SELECT status, COUNT(*) AS count FROM cdk_mappings GROUP BY status")
    .all() as Array<{ status: CdkStatus; count: number }>;
  const stats: Record<CdkStatus | "total", number> = {
    total: 0,
    available: 0,
    reserved: 0,
    used: 0,
    invalid: 0,
    disabled: 0,
  };
  for (const row of rows) {
    stats[row.status] = row.count;
    stats.total += row.count;
  }
  return stats;
}

export function listCdkMappings(filters: {
  status?: string;
  q?: string;
  limit?: number;
  offset?: number;
}) {
  const clauses: string[] = [];
  const params: Record<string, string | number> = {};
  const status = filters.status?.trim() as CdkStatus | undefined;
  if (status && ALLOWED_STATUSES.has(status)) {
    clauses.push("cdk_mappings.status = @status");
    params.status = status;
  }
  const q = filters.q?.trim();
  if (q) {
    clauses.push(
      "(cdk_mappings.public_cdk LIKE @q OR cdk_mappings.upstream_cdk LIKE @q OR users.email LIKE @q OR redeem_items.upstream_order_id LIKE @q)",
    );
    params.q = `%${q}%`;
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  params.limit = Math.min(Math.max(filters.limit ?? 100, 1), 500);
  params.offset = Math.max(filters.offset ?? 0, 0);

  const total = (
    db
      .prepare(
        `SELECT COUNT(*) AS count
         FROM cdk_mappings
         LEFT JOIN redeem_items ON redeem_items.id = cdk_mappings.redeem_item_id
         LEFT JOIN redeem_jobs ON redeem_jobs.id = redeem_items.job_id
         LEFT JOIN users ON users.id = cdk_mappings.reserved_by_user_id
         ${where}`,
      )
      .get(params) as { count: number }
  ).count;

  const rows = db
    .prepare(
      `SELECT
         cdk_mappings.id,
         cdk_mappings.public_cdk AS publicCdk,
         cdk_mappings.upstream_cdk AS upstreamCdk,
         cdk_mappings.status,
         cdk_mappings.last_error AS lastError,
         cdk_mappings.imported_at AS importedAt,
         cdk_mappings.reserved_at AS reservedAt,
         cdk_mappings.used_at AS usedAt,
         cdk_mappings.updated_at AS updatedAt,
         redeem_items.id AS itemId,
         redeem_items.status AS itemStatus,
         redeem_items.upstream_order_id AS upstreamOrderId,
         redeem_jobs.id AS jobId,
         users.email AS userEmail
       FROM cdk_mappings
       LEFT JOIN redeem_items ON redeem_items.id = cdk_mappings.redeem_item_id
       LEFT JOIN redeem_jobs ON redeem_jobs.id = redeem_items.job_id
       LEFT JOIN users ON users.id = cdk_mappings.reserved_by_user_id
       ${where}
       ORDER BY cdk_mappings.imported_at DESC
       LIMIT @limit OFFSET @offset`,
    )
    .all(params);

  return { total, items: rows };
}
