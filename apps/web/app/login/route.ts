import { randomBytes, createHash } from "crypto";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

function base64Url(input: Buffer) {
  return input.toString("base64url");
}

function pkceChallenge(verifier: string) {
  return createHash("sha256").update(verifier).digest("base64url");
}

export async function GET(request: NextRequest) {
  const issuer = process.env.OIDC_ISSUER ?? "http://localhost:3001";
  const clientId = process.env.OIDC_CLIENT_ID ?? "creative";
  const redirectUri =
    process.env.OIDC_REDIRECT_URI ?? "http://localhost:3000/auth/callback";
  const plan = request.nextUrl.searchParams.get("plan") ?? undefined;

  const verifier = base64Url(randomBytes(32));
  const challenge = pkceChallenge(verifier);
  const state = base64Url(randomBytes(16));

  const authorizeUrl = new URL("/oauth/authorize", issuer);
  authorizeUrl.searchParams.set("client_id", clientId);
  authorizeUrl.searchParams.set("redirect_uri", redirectUri);
  authorizeUrl.searchParams.set("response_type", "code");
  authorizeUrl.searchParams.set("scope", "openid profile email");
  authorizeUrl.searchParams.set("state", state);
  authorizeUrl.searchParams.set("code_challenge", challenge);
  authorizeUrl.searchParams.set("code_challenge_method", "S256");

  const response = NextResponse.redirect(authorizeUrl.toString());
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
