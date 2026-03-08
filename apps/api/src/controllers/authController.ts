import type { Request, Response } from "express";
import {
  createTokenSchema,
  registerUserSchema,
  passwordLoginSchema,
  planSelectionSchema,
  oauthCallbackSchema
} from "../schemas/authSchemas";
import { issueUserToken } from "../services/authService";
import { asyncHandler } from "../utils/asyncHandler";
import { UserModel, PurchaseModel } from "../models";
import { hashPassword, verifyPassword } from "../utils/password";
import type { AuthenticatedRequest } from "../types/express";
import { allocateOnRegistration, type PlanSnapshot } from "../services/token/allocateOnRegistration";
import { Types } from "mongoose";
import {
  consumePkceVerifier,
  generatePkcePair,
  purgeExpiredPkce,
  savePkceVerifier,
  startPkceCleanup
} from "../services/pkceStore";

const PLAN_REGISTRY: Record<string, PlanSnapshot> = {
  free: {
    key: "free",
    name: "Free",
    billing: { currency: "INR" },
    tokens: { included: 15000 }
  },
  starter: {
    key: "starter",
    name: "Starter",
    billing: { currency: "INR" },
    tokens: { included: 200000 }
  },
  pro: {
    key: "pro",
    name: "Pro",
    billing: { currency: "INR" },
    tokens: { included: 1200000 }
  },
  team: {
    key: "team",
    name: "Team",
    billing: { currency: "INR" },
    tokens: { included: 3000000 }
  }
};

const resolvePlanSnapshot = (planKey: string): PlanSnapshot => {
  return PLAN_REGISTRY[planKey] ?? PLAN_REGISTRY.starter;
};

const PARENT_API_BASE_URL = process.env.PARENT_API_BASE_URL ?? "http://localhost:4007";
const CHILD_CALLBACK_URL =
  process.env.CHILD_CALLBACK_URL ?? "http://localhost:4005/auth/callback";
const OAUTH_CLIENT_ID = "creative";

export const createToken = asyncHandler(async (req: Request, res: Response) => {
  const payload = createTokenSchema.parse(req.body);
  const result = await issueUserToken(payload);
  res.json({ token: result.token, user: result.claims, created: result.created });
});

const simulatePayment = async () => {
  await new Promise((resolve) => setTimeout(resolve, 500));
  return {
    status: "success" as const,
    gateway: "sandbox",
    reference: `sim_${Date.now()}`
  };
};

export const registerUser = asyncHandler(async (req: Request, res: Response) => {
  const payload = registerUserSchema.parse(req.body);
  const email = payload.email.toLowerCase();

  const existing = await UserModel.findOne({ email });
  if (existing) {
    res.status(409).json({
      error: "An account already exists for this email address."
    });
    return;
  }

  const payment = await simulatePayment();
  const passwordHash = hashPassword(payload.password);
  const { token, claims, created } = await issueUserToken({
    userId: email,
    email,
    plan: payload.plan,
    passwordHash
  });

  if (payload.name) {
    await UserModel.findByIdAndUpdate(claims.sub, { name: payload.name });
  }

  const planSnapshot = resolvePlanSnapshot(payload.plan);
  const userObjectId = new Types.ObjectId(claims.sub);

  const allocation = await allocateOnRegistration(userObjectId, planSnapshot, payment.reference);
  await PurchaseModel.create({ userId: userObjectId, planSnapshot });

  res.status(201).json({
    payment,
    token,
    created,
    user: {
      id: claims.sub,
      email: claims.email,
      plan: claims.plan,
      roles: claims.roles,
      name: payload.name ?? null
    },
    wallet: {
      credited: allocation.credited,
      balance: allocation.balance
    }
  });
});

export const loginWithPassword = asyncHandler(async (req: Request, res: Response) => {
  const payload = passwordLoginSchema.parse(req.body);
  const email = payload.email.toLowerCase();
  const user = await UserModel.findOne({ email });

  if (!user || !user.passwordHash || !verifyPassword(payload.password, user.passwordHash)) {
    res.status(401).json({ error: "Invalid email or password." });
    return;
  }

  const { token, claims } = await issueUserToken({
    userId: user._id.toHexString(),
    email: user.email,
    plan: user.plan,
    preferredProvider: user.preferredProvider,
    preferredModel: user.preferredModel
  });

  res.json({
    token,
    user: {
      id: claims.sub,
      email: claims.email,
      plan: claims.plan,
      roles: claims.roles,
      name: user.name ?? null
    }
  });
});

export const completePlanSelection = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const payload = planSelectionSchema.parse(req.body);

    const payment = await simulatePayment();
    await UserModel.findByIdAndUpdate(req.user.sub, { plan: payload.plan });
    const planSnapshot = resolvePlanSnapshot(payload.plan);
    const userObjectId = new Types.ObjectId(req.user.sub);
    const allocation = await allocateOnRegistration(userObjectId, planSnapshot, payment.reference, "plan-upgrade");
    await PurchaseModel.create({ userId: userObjectId, planSnapshot });
    const { token, claims } = await issueUserToken({
      userId: req.user.sub,
      email: req.user.email,
      plan: payload.plan,
      preferredProvider: req.user.preferredProvider,
      preferredModel: req.user.preferredModel
    });

    res.json({
      payment,
      token,
      user: {
        id: claims.sub,
        email: claims.email,
        plan: claims.plan,
        roles: claims.roles
      },
      wallet: {
        credited: allocation.credited,
        balance: allocation.balance
      }
    });
  }
);

export const createPkceSession = asyncHandler(async (_req: Request, res: Response) => {
  startPkceCleanup();
  purgeExpiredPkce();
  const { state, verifier, challenge } = generatePkcePair();
  savePkceVerifier(state, verifier);
  res.json({ ok: true, state, code_challenge: challenge, code_challenge_method: "S256" });
});

const getAccessTokenFromParentResponse = (
  data: Record<string, unknown>
): string | null => {
  if (typeof data.access_token === "string") {
    return data.access_token;
  }
  if (typeof data.accessToken === "string") {
    return data.accessToken;
  }
  return null;
};

const decodeParentTokenPayload = (token: string): Record<string, unknown> | null => {
  const parts = token.split(".");
  if (parts.length < 2) {
    return null;
  }
  try {
    const decoded = Buffer.from(parts[1], "base64url").toString("utf-8");
    return JSON.parse(decoded) as Record<string, unknown>;
  } catch {
    return null;
  }
};

export const exchangeOAuthCode = asyncHandler(async (req: Request, res: Response) => {
  const payload = oauthCallbackSchema.parse(req.body);

  if (!payload.code) {
    res.status(400).json({ ok: false, error: "missing_code" });
    return;
  }
  if (!payload.state) {
    res.status(400).json({ ok: false, error: "missing_state" });
    return;
  }

  // Use code_verifier from client (modern flow) or fall back to server-side store (legacy flow)
  let codeVerifier = payload.code_verifier;

  if (!codeVerifier) {
    // Fallback: try to retrieve from server-side PKCE store
    startPkceCleanup();
    purgeExpiredPkce();
    codeVerifier = consumePkceVerifier(payload.state);

    if (!codeVerifier) {
      res.status(400).json({ ok: false, error: "missing_pkce_verifier" });
      return;
    }
  }

  const tokenRes = await fetch(`${PARENT_API_BASE_URL}/api/oauth/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      grant_type: "authorization_code",
      client_id: OAUTH_CLIENT_ID,
      code: payload.code,
      redirect_uri: CHILD_CALLBACK_URL,
      code_verifier: codeVerifier
    })
  });

  const responseBody = (await tokenRes.json().catch(() => ({}))) as Record<string, unknown>;

  if (!tokenRes.ok) {
    const parentError =
      (typeof responseBody.error === "string" && responseBody.error) ||
      (typeof responseBody.message === "string" && responseBody.message) ||
      "unknown";
    console.error("[auth] parent /oauth/token failed", {
      status: tokenRes.status,
      parentError,
      keys: Object.keys(responseBody ?? {})
    });
    res.status(401).json({
      ok: false,
      error: "parent_token_exchange_failed",
      parent_status: tokenRes.status,
      parent_error: parentError
    });
    return;
  }

  const accessToken = getAccessTokenFromParentResponse(responseBody);
  if (!accessToken) {
    const keys = Object.keys(responseBody ?? {});
    console.error("[auth] parent /oauth/token missing access_token", {
      status: tokenRes.status,
      keys
    });
    res.status(401).json({
      ok: false,
      error: "missing_access_token",
      details: "Parent /oauth/token did not return access_token"
    });
    return;
  }

  const responseUser = ((responseBody.user ??
    (responseBody.data as Record<string, unknown> | undefined)?.user ??
    null) as
    | {
        id?: string;
        email?: string;
        plan?: string;
        roles?: string[];
        name?: string;
        mobile?: string;
        first_name?: string;
        last_name?: string;
        country_code?: string;
      }
    | null);

  const fallbackPayload = responseUser ? null : decodeParentTokenPayload(accessToken);
  const entitlements = (responseBody.entitlements ??
    (responseBody.data as Record<string, unknown> | undefined)?.entitlements ??
    null) as Record<string, any> | null;
  const creativeEntitlement = entitlements?.creative ?? null;

  const userEmail =
    responseUser?.email ??
    (typeof responseBody.email === "string" ? responseBody.email : undefined) ??
    (typeof fallbackPayload?.email === "string" ? fallbackPayload.email : undefined) ??
    (responseUser?.mobile ? `${responseUser.mobile}@parent.local` : undefined);
  const userId =
    responseUser?.id ??
    (typeof responseBody.sub === "string" ? responseBody.sub : undefined) ??
    (typeof fallbackPayload?.sub === "string" ? fallbackPayload.sub : undefined) ??
    userEmail;

  if (!userEmail || !userId) {
    const payloadKeys = fallbackPayload ? Object.keys(fallbackPayload) : [];
    const responseKeys = Object.keys(responseBody ?? {});
    const dataKeys =
      typeof responseBody.data === "object" && responseBody.data
        ? Object.keys(responseBody.data as Record<string, unknown>)
        : [];
    console.error("[auth] parent /oauth/token missing user info", {
      status: tokenRes.status,
      responseKeys,
      dataKeys,
      payloadKeys
    });
    res.status(401).json({
      ok: false,
      error: "missing_user",
      details: "Parent /oauth/token did not include user identity"
    });
    return;
  }

  const plan =
    responseUser?.plan ??
    (typeof responseBody.plan === "string" ? responseBody.plan : undefined) ??
    (typeof creativeEntitlement?.plan_code === "string" ? creativeEntitlement.plan_code : undefined) ??
    (typeof fallbackPayload?.plan === "string" ? fallbackPayload.plan : undefined) ??
    "starter";
  const roles =
    responseUser?.roles ??
    (Array.isArray((responseBody as Record<string, unknown>).roles)
      ? ((responseBody as Record<string, unknown>).roles as string[])
      : undefined) ??
    (Array.isArray(fallbackPayload?.roles) ? (fallbackPayload.roles as string[]) : undefined);

  const userName =
    responseUser?.name ??
    (responseUser?.first_name
      ? [responseUser.first_name, responseUser.last_name].filter(Boolean).join(" ")
      : undefined);

  const { token, claims } = await issueUserToken({
    userId,
    email: userEmail,
    plan,
    roles,
    ...(userName ? { name: userName } : {})
  });

  // Persist parent access_token so child API can call parent wallet endpoints
  const expiresIn = typeof responseBody.expires_in === "number"
    ? responseBody.expires_in
    : 3600;
  await UserModel.findByIdAndUpdate(claims.sub, {
    parentAccessToken: accessToken,
    parentAccessTokenExpiresAt: new Date(Date.now() + expiresIn * 1000)
  });

  res.cookie("creative_session", token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days, matches JWT expiry
  });

  res.json({ ok: true });
});

export const logout = asyncHandler(async (_req: Request, res: Response) => {
  res.clearCookie("creative_session", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/"
  });
  res.json({ ok: true });
});
