import type { Response } from "express";
import type { AuthenticatedRequest } from "../types/express";
import { asyncHandler } from "../utils/asyncHandler";
import { rechargeWalletSchema, walletTransactionsQuerySchema } from "../schemas/walletSchemas";
import { getTransactions, rechargeWalletViaParent } from "../services/parentWalletClient.js";

export const listWalletTransactions = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { cursor, limit = 25, kind = "all", type, source } = walletTransactionsQuerySchema.parse(req.query);

  const params: Record<string, unknown> = { limit };
  if (cursor) params.cursor = cursor;
  if (type) params.type = type;
  if (kind && kind !== "all") params.kind = kind;
  if (source) params.source = source;

  const result = await getTransactions(req.user.sub, params);
  res.json(result);
});

export const rechargeWallet = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const payload = rechargeWalletSchema.parse(req.body);
  const refId = payload.reference ?? `recharge:${req.user.sub}:${Date.now()}`;

  const result = await rechargeWalletViaParent(
    req.user.sub,
    payload.tokens,
    "recharge",
    refId
  );

  res.json(result);
});
