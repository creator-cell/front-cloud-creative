import { UserModel } from "../models/index.js";

const PARENT_API_BASE = process.env.PARENT_API_BASE_URL ?? "http://localhost:4007";
const WALLET_BASE = `${PARENT_API_BASE}/api/creative/wallet`;
const REQUEST_TIMEOUT = 10_000;

// --------------- Error classes ---------------

export class ParentWalletError extends Error {
  constructor(
    message: string,
    public statusCode: number = 500,
    public parentError?: string
  ) {
    super(message);
    this.name = "ParentWalletError";
  }
}

export class ParentTokenError extends ParentWalletError {
  constructor(message: string) {
    super(message, 401);
    this.name = "ParentTokenError";
  }
}

export class InsufficientFundsError extends ParentWalletError {
  constructor() {
    super("INSUFFICIENT_TOKENS_FOR_HOLD", 402);
    this.name = "InsufficientFundsError";
  }
}

// --------------- Token retrieval ---------------

async function getParentAccessToken(userId: string): Promise<string> {
  const user = await UserModel.findById(userId)
    .select({ parentAccessToken: 1, parentAccessTokenExpiresAt: 1 })
    .lean()
    .exec();

  if (!user?.parentAccessToken) {
    throw new ParentTokenError("NO_PARENT_TOKEN");
  }

  if (
    user.parentAccessTokenExpiresAt &&
    user.parentAccessTokenExpiresAt < new Date()
  ) {
    throw new ParentTokenError("PARENT_TOKEN_EXPIRED");
  }

  return user.parentAccessToken;
}

// --------------- HTTP helpers ---------------

async function parentFetch<T>(
  userId: string,
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const accessToken = await getParentAccessToken(userId);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);

  try {
    const res = await fetch(`${WALLET_BASE}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
        ...options.headers
      }
    });

    const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;

    if (!res.ok) {
      const parentMsg =
        (typeof body.error === "string" && body.error) ||
        (typeof body.message === "string" && body.message) ||
        "unknown";

      if (res.status === 402) throw new InsufficientFundsError();
      if (res.status === 401) throw new ParentTokenError("PARENT_TOKEN_REJECTED");

      throw new ParentWalletError(
        `Parent wallet API error: ${parentMsg}`,
        res.status,
        parentMsg
      );
    }

    return body as T;
  } finally {
    clearTimeout(timeout);
  }
}

// --------------- Response types ---------------

export type WalletBalance = {
  tokenBalance: number;
  holdAmount: number;
  currency: string;
};

export type HoldResult = {
  holdId: string;
  holdTokens: number;
  walletBalance: number;
  holdAmount: number;
};

export type SettleResult = {
  holdTokens: number;
  spentTokens: number;
  releasedTokens: number;
  finalCostCents: number;
};

export type ReleaseResult = {
  releasedTokens: number;
  hadHold: boolean;
};

export type TransactionsResult = {
  items: Array<Record<string, unknown>>;
  nextCursor: string | null;
};

export type RechargeResult = {
  credited: number;
  balance: number;
  idempotent: boolean;
};

// --------------- Public API ---------------

export async function getWalletBalance(userId: string): Promise<WalletBalance> {
  return parentFetch<WalletBalance>(userId, "");
}

export async function holdTokens(
  userId: string,
  amount: number,
  refId: string
): Promise<HoldResult> {
  return parentFetch<HoldResult>(userId, "/hold", {
    method: "POST",
    body: JSON.stringify({ amount, refId })
  });
}

export async function settleTokens(
  userId: string,
  holdId: string,
  actualAmount: number,
  provider: string,
  model: string
): Promise<SettleResult> {
  return parentFetch<SettleResult>(userId, "/settle", {
    method: "POST",
    body: JSON.stringify({ holdId, actualAmount, provider, model })
  });
}

export async function releaseHold(
  userId: string,
  holdId: string
): Promise<ReleaseResult> {
  return parentFetch<ReleaseResult>(userId, "/release", {
    method: "POST",
    body: JSON.stringify({ holdId })
  });
}

export async function getTransactions(
  userId: string,
  params: Record<string, unknown> = {}
): Promise<TransactionsResult> {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null) qs.set(k, String(v));
  }
  const query = qs.toString();
  const raw = await parentFetch<Record<string, unknown>>(userId, `/transactions${query ? `?${query}` : ""}`);

  // Normalize: parent may return { items, transactions, data, or a flat array }
  const items: Array<Record<string, unknown>> = Array.isArray(raw)
    ? raw
    : Array.isArray(raw.items)
      ? raw.items
      : Array.isArray(raw.transactions)
        ? raw.transactions
        : Array.isArray(raw.data)
          ? raw.data
          : [];

  const nextCursor =
    typeof raw.nextCursor === "string" ? raw.nextCursor : null;

  return { items, nextCursor };
}

export async function rechargeWalletViaParent(
  userId: string,
  amount: number,
  source: string,
  refId: string
): Promise<RechargeResult> {
  return parentFetch<RechargeResult>(userId, "/recharge", {
    method: "POST",
    body: JSON.stringify({ amount, source, refId })
  });
}
