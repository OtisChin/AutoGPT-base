import type { ItemStatus, JobStatus, RedeemJobRecord } from "./types.js";

const upstreamStatusMap: Record<string, ItemStatus> = {
  extracting: "extracting",
  awaiting_scan: "awaiting_scan",
  scanned: "scanned",
  success: "succeeded",
  failed: "failed",
  expired: "expired",
};

export function mapUpstreamStatus(status: string | undefined): ItemStatus {
  if (!status) return "extracting";
  return upstreamStatusMap[status] ?? "failed";
}

export function aggregateJobStatus(job: RedeemJobRecord): JobStatus {
  const statuses = job.items.map((item) => item.status);
  if (statuses.every((status) => status === "succeeded")) return "succeeded";
  if (
    statuses.every((status) =>
      ["succeeded", "failed", "expired", "cdk_invalid"].includes(status),
    )
  ) {
    return statuses.some((status) => status === "succeeded")
      ? "succeeded"
      : "failed";
  }
  if (statuses.some((status) => status === "validating_cdk")) {
    return "validating";
  }
  if (
    statuses.some((status) =>
      ["submitting_order", "extracting", "awaiting_scan", "scanned"].includes(
        status,
      ),
    )
  ) {
    return "processing";
  }
  return "queued";
}

export function isTerminalItem(status: ItemStatus) {
  return ["succeeded", "failed", "expired", "cdk_invalid"].includes(status);
}
