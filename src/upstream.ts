import { config } from "./config.js";
import type { UpstreamOrder } from "./types.js";

export class UpstreamError extends Error {
  status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = "UpstreamError";
    this.status = status;
  }
}

async function upstreamJson<T>(path: string, init: RequestInit = {}) {
  if (!config.upstreamAccessToken) {
    throw new UpstreamError("ICE_UPI_ACCESS_TOKEN is not configured");
  }

  const response = await fetch(`${config.upstreamBaseUrl}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      "X-Access-Token": config.upstreamAccessToken,
      ...init.headers,
    },
  });
  const body = (await response.json().catch(() => null)) as
    | (T & { detail?: string; error?: string; message?: string })
    | null;

  if (!response.ok) {
    throw new UpstreamError(
      body?.detail ?? body?.error ?? body?.message ?? `服务 HTTP ${response.status}`,
      response.status,
    );
  }

  return body as T;
}

export function verifyCdk(cdk: string) {
  return upstreamJson<Record<string, unknown>>("/api/upi/redeem", {
    method: "POST",
    body: JSON.stringify({ cdk }),
  });
}

export function createUpstreamOrder(cdk: string, accessToken: string) {
  return upstreamJson<{ order_id: string }>("/api/upi/orders", {
    method: "POST",
    body: JSON.stringify({ cdk, access_token: accessToken }),
  });
}

export function getUpstreamOrder(orderId: string) {
  return upstreamJson<UpstreamOrder>(`/api/upi/orders/${encodeURIComponent(orderId)}`);
}

export function recheckUpstreamOrder(orderId: string) {
  return upstreamJson<Record<string, unknown>>(
    `/api/upi/orders/${encodeURIComponent(orderId)}/recheck`,
    {
      method: "POST",
      body: "{}",
    },
  );
}

export function retryUpstreamOrder(orderId: string) {
  return upstreamJson<{ order_id: string }>(
    `/api/upi/orders/${encodeURIComponent(orderId)}/retry`,
    {
      method: "POST",
      body: "{}",
    },
  );
}

export function getPendingQueue() {
  return upstreamJson<{ active?: number; pending?: number }>("/api/upi/pending");
}
