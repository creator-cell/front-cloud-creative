import { releaseHold } from "../parentWalletClient.js";

type CancelChatHoldResult = {
  releasedTokens: number;
  hadHold: boolean;
};

export async function cancelChatHold(
  userId: string,
  holdId: string
): Promise<CancelChatHoldResult> {
  try {
    const result = await releaseHold(userId, holdId);

    console.info("[chat][hold] hold cancelled via parent", {
      userId,
      holdId,
      releasedTokens: result.releasedTokens
    });

    return result;
  } catch (error) {
    console.error("[cancelChatHold] parent release failed", { userId, holdId, error });
    return { releasedTokens: 0, hadHold: false };
  }
}
