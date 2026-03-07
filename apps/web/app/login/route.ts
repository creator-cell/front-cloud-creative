import { randomBytes, createHash } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { buildAuthorizeUrl } from "@/lib/auth/oidc";

export const runtime = "nodejs";

function base64Url(input: Buffer) {
  return input.toString("base64url");
}

function pkceChallenge(verifier: string) {
  return createHash("sha256").update(verifier).digest("base64url");
}

export async function GET(request: NextRequest) {
  const authorizeBaseUrl =
    process.env.PARENT_AUTHORIZE_URL ?? "http://localhost:4007/oauth/authorize";
  const clientId = process.env.OIDC_CLIENT_ID ?? "creative";
  const redirectUri = `${request.nextUrl.origin}/auth/callback`;
  const plan = request.nextUrl.searchParams.get("plan") ?? undefined;

  const verifier = base64Url(randomBytes(32));
  const challenge = pkceChallenge(verifier);
  const state = base64Url(randomBytes(16));

  const authorizeUrl = buildAuthorizeUrl({
    authorizeBaseUrl,
    clientId,
    redirectUri,
    state,
    codeChallenge: challenge,
    additionalParams: { prompt: "login" },
  });

  const response = NextResponse.redirect(authorizeUrl);
  response.cookies.set("pkce_verifier", verifier, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 10 * 60,
  });
  response.cookies.set("oidc_state", state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 10 * 60,
  });
  if (plan) {
    response.cookies.set("selected_plan", plan, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60,
    });
  }

  return response;
}
