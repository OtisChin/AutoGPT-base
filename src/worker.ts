import { config } from "./config.js";
import { publish } from "./events.js";
import { getJob, setJobStatus, terminalStatus, updateItem } from "./store.js";
import { mapUpstreamStatus } from "./status.js";
import type { RedeemItemInput, RedeemJobRecord } from "./types.js";
import {
  createUpstreamOrder,
  getUpstreamOrder,
  recheckUpstreamOrder,
  retryUpstreamOrder,
  UpstreamError,
  verifyCdk,
} from "./upstream.js";

const activePollers = new Set<string>();
let activeUpstream = 0;
const queue: Array<() => void> = [];

function enqueue<T>(task: () => Promise<T>) {
  return new Promise<T>((resolve, reject) => {
    const run = () => {
      activeUpstream += 1;
      task()
        .then(resolve, reject)
        .finally(() => {
          activeUpstream -= 1;
          queue.shift()?.();
        });
    };

    if (activeUpstream < config.maxConcurrentUpstream) run();
    else queue.push(run);
  });
}

function emit(jobId: string) {
  const job = getJob(jobId);
  if (job) publish(job);
}

function updateAndEmit(
  jobId: string,
  itemId: string,
  patch: Parameters<typeof updateItem>[2],
) {
  updateItem(jobId, itemId, patch);
  const job = setJobStatus(jobId);
  if (job) publish(job);
}

function tokenTail(token: string) {
  return token.slice(-6);
}

async function processItem(
  jobId: string,
  itemId: string,
  input: RedeemItemInput,
) {
  updateAndEmit(jobId, itemId, { status: "validating_cdk" });
  try {
    await enqueue(() => verifyCdk(input.cdk));
  } catch (error) {
    const isCdkError =
      error instanceof UpstreamError &&
      (error.status === 400 || error.status === 422);
    updateAndEmit(jobId, itemId, {
      status: isCdkError ? "cdk_invalid" : "failed",
      error: error instanceof Error ? error.message : "CDK 校验失败",
    });
    return;
  }

  updateAndEmit(jobId, itemId, { status: "submitting_order" });
  try {
    const response = await enqueue(() =>
      createUpstreamOrder(input.cdk, input.accessToken),
    );
    updateAndEmit(jobId, itemId, {
      status: "extracting",
      upstreamOrderId: response.order_id,
      message: "兑换任务已创建",
    });
    startPolling(jobId, itemId, response.order_id);
  } catch (error) {
    updateAndEmit(jobId, itemId, {
      status: "failed",
      error: error instanceof Error ? error.message : "订单提交失败",
    });
  }
}

export function startJob(job: RedeemJobRecord, inputs: RedeemItemInput[]) {
  for (let index = 0; index < job.items.length; index += 1) {
    const item = job.items[index];
    const input = inputs[index];
    void processItem(job.id, item.id, {
      ...input,
      cdk: item.upstreamCdk ?? item.cdk,
    });
  }
  const updated = setJobStatus(job.id);
  if (updated) publish(updated);
}

export function startPolling(jobId: string, itemId: string, upstreamOrderId: string) {
  if (activePollers.has(itemId)) return;
  activePollers.add(itemId);

  const poll = async () => {
    const item = getJob(jobId)?.items.find((candidate) => candidate.id === itemId);
    if (!item || terminalStatus(item.status)) {
      activePollers.delete(itemId);
      return;
    }

    try {
      const upstream = await enqueue(() => getUpstreamOrder(upstreamOrderId));
      const status = mapUpstreamStatus(upstream.status);
      updateAndEmit(jobId, itemId, {
        status,
        plan: upstream.plan,
        error: upstream.error ?? upstream.detail,
        message:
          status === "succeeded"
            ? "ChatGPT Plus 兑换成功"
            : upstream.message,
      });
    } catch (error) {
      updateAndEmit(jobId, itemId, {
        error: error instanceof Error ? error.message : "状态查询失败",
      });
    }

    const next = getJob(jobId)?.items.find((candidate) => candidate.id === itemId);
    if (next && !terminalStatus(next.status)) {
      setTimeout(poll, config.pollIntervalMs);
    } else {
      activePollers.delete(itemId);
    }
  };

  setTimeout(poll, 0);
}

export async function recheckItem(jobId: string, itemId: string) {
  const item = getJob(jobId)?.items.find((candidate) => candidate.id === itemId);
  if (!item?.upstreamOrderId) {
    throw new Error("该任务尚未创建订单，无法复检");
  }

  updateAndEmit(jobId, itemId, {
    error: null,
    message: "已提交复检",
  });
  await enqueue(() => recheckUpstreamOrder(item.upstreamOrderId!));
  startPolling(jobId, itemId, item.upstreamOrderId);
  emit(jobId);
}

export async function retryItem(jobId: string, itemId: string) {
  const item = getJob(jobId)?.items.find((candidate) => candidate.id === itemId);
  if (!item?.upstreamOrderId) {
    throw new Error("该任务尚未创建订单，无法重试");
  }

  updateAndEmit(jobId, itemId, {
    status: "submitting_order",
    error: null,
    message: "正在重新提交",
  });
  const response = await enqueue(() => retryUpstreamOrder(item.upstreamOrderId!));
  updateAndEmit(jobId, itemId, {
    status: "extracting",
    upstreamOrderId: response.order_id,
    error: null,
    message: "已重新提交",
  });
  startPolling(jobId, itemId, response.order_id);
  emit(jobId);
}

export async function resubmitItem(
  jobId: string,
  itemId: string,
  accessToken: string,
) {
  const item = getJob(jobId)?.items.find((candidate) => candidate.id === itemId);
  if (!item) {
    throw new Error("任务项不存在");
  }
  if (item.status === "succeeded") {
    throw new Error("已成功的任务无需更换 Token");
  }

  updateAndEmit(jobId, itemId, {
    status: "submitting_order",
    tokenTail: tokenTail(accessToken),
    upstreamOrderId: null,
    plan: null,
    error: null,
    message: "正在使用新 Token 提交",
  });

  try {
    const response = await enqueue(() =>
      createUpstreamOrder(item.upstreamCdk ?? item.cdk, accessToken),
    );
    updateAndEmit(jobId, itemId, {
      status: "extracting",
      upstreamOrderId: response.order_id,
      plan: null,
      error: null,
      message: "已使用新 Token 提交",
    });
    startPolling(jobId, itemId, response.order_id);
  } catch (error) {
    updateAndEmit(jobId, itemId, {
      status: "failed",
      error: error instanceof Error ? error.message : "Token 更换提交失败",
    });
  }
}
