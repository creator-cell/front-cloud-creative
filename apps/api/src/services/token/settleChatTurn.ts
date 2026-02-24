import { Types } from "mongoose";
import TokenUsageModel from "../../models/TokenUsage.js";
import { settleTokens } from "../parentWalletClient.js";
import { summarizeTokens, ensureObjectId } from "./estimate.js";

type SettleChatTurnInput = {
  userId: string;
  turnId: string;
  holdId: string;
  provider: string;
  model: string;
  conversationId?: Types.ObjectId | string;
  chatTurnMongoId?: Types.ObjectId;
  tokensIn: number;
  tokensOut: number;
  latencyMs?: number;
};

type SettleChatTurnResult = {
  holdTokens: number;
  spentTokens: number;
  releasedTokens: number;
  finalCostCents: number;
};

export async function settleChatTurn(input: SettleChatTurnInput): Promise<SettleChatTurnResult> {
  const totalTokens = summarizeTokens(input.tokensIn, input.tokensOut);

  const result = await settleTokens(
    input.userId,
    input.holdId,
    totalTokens,
    input.provider,
    input.model
  );

  // Record TokenUsage locally for analytics (non-critical)
  try {
    const conversationId = ensureObjectId(input.conversationId);
    const turnMongoId = ensureObjectId(input.chatTurnMongoId);

    await TokenUsageModel.findOneAndUpdate(
      {
        userId: new Types.ObjectId(input.userId),
        conversationId,
        turnId: turnMongoId,
        provider: input.provider,
        model: input.model
      },
      {
        $set: {
          userId: new Types.ObjectId(input.userId),
          conversationId,
          turnId: turnMongoId,
          provider: input.provider,
          model: input.model,
          tokensIn: input.tokensIn,
          tokensOut: input.tokensOut,
          totalTokens,
          estimatedCostCents: result.finalCostCents,
          finalCostCents: result.finalCostCents,
          latencyMs: input.latencyMs ?? 0,
          status: "completed"
        }
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).exec();
  } catch (err) {
    console.error("[settle] TokenUsage local write failed (non-fatal)", err);
  }

  console.info("[chat][settle] turn completed via parent", {
    turnId: input.turnId,
    userId: input.userId,
    spentTokens: result.spentTokens,
    holdTokens: result.holdTokens,
    releasedTokens: result.releasedTokens,
    finalCostCents: result.finalCostCents
  });

  return result;
}
