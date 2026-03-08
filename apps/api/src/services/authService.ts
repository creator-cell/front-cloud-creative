import jwt from "jsonwebtoken";
import { Types } from "mongoose";
import { env } from "../config/env";
import { UserModel } from "../models";
import type { AuthClaims, Role } from "../types/express";
import type { PlanTier } from "../constants/plans";
import type { ProviderId } from "../providers/types";

interface IssueTokenInput {
  userId: string;
  email: string;
  plan: PlanTier;
  name?: string;
  preferredProvider?: ProviderId;
  preferredModel?: string;
  passwordHash?: string;
}

const elevatedRoles: Role[] = ["owner", "admin", "analyst", "support", "billing", "user"];

const resolveInitialRoles = async (email: string): Promise<Role[]> => {
  const normalized = email.toLowerCase();
  if (env.superAdmins.includes(normalized)) {
    return elevatedRoles;
  }

  const count = await UserModel.estimatedDocumentCount();
  if (count === 0) {
    return ["owner", "admin", "user"];
  }
  return ["user"];
};

export const issueUserToken = async ({
  userId,
  email,
  plan,
  name: inputName,
  preferredProvider,
  preferredModel,
  passwordHash
}: IssueTokenInput): Promise<{ token: string; claims: AuthClaims; created: boolean }> => {
  const existing = Types.ObjectId.isValid(userId)
    ? await UserModel.findById(userId)
    : await UserModel.findOne({ email });

  const resolvedPlan: PlanTier =
    existing && existing.plan && plan === "free" && existing.plan !== "free"
      ? (existing.plan as PlanTier)
      : plan;

  let user = existing;
  let created = false;
  if (user) {
    user = await UserModel.findByIdAndUpdate(
      user._id,
      {
        email,
        plan: resolvedPlan,
        preferredProvider,
        preferredModel,
        ...(passwordHash ? { passwordHash } : {}),
        ...(inputName ? { name: inputName } : {})
      },
      { new: true }
    );
  } else {
    const roles = await resolveInitialRoles(email);
    user = await UserModel.create({
      _id: Types.ObjectId.isValid(userId) ? new Types.ObjectId(userId) : undefined,
      email,
      plan: resolvedPlan,
      preferredProvider,
      preferredModel,
      roles,
      passwordHash
    });
    created = true;
  }

  const normalizedEmail = email.toLowerCase();
  if (env.superAdmins.includes(normalizedEmail) && user) {
    const roleSet = new Set<Role>([...(user.roles ?? []), ...elevatedRoles]);
    if (roleSet.size !== (user.roles?.length ?? 0)) {
      user.roles = Array.from(roleSet);
      await user.save();
    }
  }

  const resolvedName = (user as { name?: string }).name ?? inputName;
  const claims: AuthClaims = {
    sub: user!._id.toHexString(),
    email: user!.email,
    plan: resolvedPlan,
    preferredProvider: user!.preferredProvider,
    preferredModel: user!.preferredModel,
    roles: user!.roles ?? ["user"],
    ...(resolvedName ? { name: resolvedName } : {}),
  };

  const token = jwt.sign(claims, env.jwtSecret, { expiresIn: "7d" });
  return { token, claims, created };
};
