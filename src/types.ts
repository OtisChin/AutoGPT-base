export type JobStatus =
  | "queued"
  | "validating"
  | "processing"
  | "succeeded"
  | "failed";

export type ItemStatus =
  | "queued"
  | "validating_cdk"
  | "cdk_invalid"
  | "submitting_order"
  | "extracting"
  | "awaiting_scan"
  | "scanned"
  | "succeeded"
  | "failed"
  | "expired";

export type RedeemItemInput = {
  cdk: string;
  accessToken: string;
};

export type RedeemItemRecord = {
  id: string;
  cdk: string;
  cdkMappingId?: string;
  upstreamCdk?: string;
  tokenTail: string;
  upstreamOrderId?: string;
  status: ItemStatus;
  plan?: string;
  message?: string;
  error?: string;
  createdAt: string;
  updatedAt: string;
};

export type RedeemJobRecord = {
  id: string;
  userId: string;
  idempotencyKey: string;
  status: JobStatus;
  items: RedeemItemRecord[];
  acceptedAt: string;
  updatedAt: string;
};

export type AuthUser = {
  id: string;
  email: string;
  displayName?: string;
  createdAt: string;
  lastLoginAt?: string;
};

export type UpstreamOrder = {
  id?: string;
  order_id?: string;
  status?: string;
  plan?: string;
  error?: string;
  detail?: string;
  message?: string;
};
