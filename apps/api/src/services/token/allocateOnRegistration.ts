import { Types } from "mongoose";

export type PlanSnapshot = {
  key: string;
  name: string;
  billing: { currency: "INR" | "USD" | "SAR" };
  tokens: { included: number };
};

// Parent app creates wallet and allocates tokens during OAuth flow.
// This function is a no-op for parent-integrated deployments.
export async function allocateOnRegistration(
  userId: Types.ObjectId,
  plan: PlanSnapshot,
  reference?: string,
  source: "registration" | "plan-upgrade" = "registration"
) {
  console.info("[allocateOnRegistration] no-op: parent handles wallet allocation", {
    userId: userId.toHexString(),
    plan: plan.key,
    source
  });
  return { credited: 0, balance: 0, idempotent: true };
}
