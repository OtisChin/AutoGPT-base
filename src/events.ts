import type { Response } from "express";
import type { RedeemJobRecord } from "./types.js";
import { serializeJob } from "./store.js";

const subscribers = new Map<string, Set<Response>>();

export function subscribe(jobId: string, response: Response) {
  const set = subscribers.get(jobId) ?? new Set<Response>();
  set.add(response);
  subscribers.set(jobId, set);
  response.on("close", () => {
    set.delete(response);
    if (set.size === 0) subscribers.delete(jobId);
  });
}

export function publish(job: RedeemJobRecord) {
  const set = subscribers.get(job.id);
  if (!set?.size) return;
  const payload = `event: job\ndata: ${JSON.stringify(serializeJob(job))}\n\n`;
  for (const response of set) response.write(payload);
}
