import { holdTokens, InsufficientFundsError } from "../parentWalletClient.js";
import { estimateHoldTokens, buildChatTurnRef } from "./estimate.js";

type StartChatHoldInput = {
  userId: string;
  turnId: string;
  provider: string;
  model: string;
  promptTokens: number;
  maxOutputTokens: number;
};

type StartChatHoldResult = {
  holdId: string;
  holdTokens: number;
  walletBalance: number;
  holdAmount: number;
};

export class TokenHoldError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TokenHoldError";
  }
}

const INSUFFICIENT_TOKENS_MESSAGE = "INSUFFICIENT_TOKENS_FOR_HOLD";

export async function startChatHold(input: StartChatHoldInput): Promise<StartChatHoldResult> {
  const holdAmount = estimateHoldTokens(input.promptTokens, input.maxOutputTokens);
  const refId = buildChatTurnRef(input.turnId);

  try {
    const result = await holdTokens(input.userId, holdAmount, refId);

    console.info("[chat][hold] hold placed via parent", {
      turnId: input.turnId,
      userId: input.userId,
      holdId: result.holdId,
      holdTokens: result.holdTokens
    });

    return {
      holdId: result.holdId,
      holdTokens: result.holdTokens,
      walletBalance: result.walletBalance,
      holdAmount: result.holdAmount
    };
  } catch (error) {
    if (error instanceof InsufficientFundsError) {
      throw new TokenHoldError(INSUFFICIENT_TOKENS_MESSAGE);
    }
    throw error;
  }
}

export const isInsufficientHoldError = (error: unknown): boolean =>
  error instanceof TokenHoldError && error.message === INSUFFICIENT_TOKENS_MESSAGE;
