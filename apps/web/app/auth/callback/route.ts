import { NextRequest, NextResponse } from "next/server";
import { createRemoteJWKSet, jwtVerify } from "jose";

export const runtime = "nodejs";

function encodeSession(session: { sub: string; email?: string; plan?: string }) {
  return Buffer.from(JSON.stringify(session)).toString("base64url");
}

export async function GET(request: NextRequest) {
  const issuer = process.env.OIDC_ISSUER ?? "http://localhost:3001";
  const clientId = process.env.OIDC_CLIENT_ID ?? "creative";
  const redirectUri =
    process.env.OIDC_REDIRECT_URI ?? "http://localhost:3000/auth/callback";

  const code = request.nextUrl.searchParams.get("code");
  if (!code) {
    return NextResponse.json({ error: "missing_code" }, { status: 400 });
  }

  const state = request.nextUrl.searchParams.get("state");
  const storedState = request.cookies.get("oidc_state")?.value;
  if (!state || !storedState || state !== storedState) {
    return NextResponse.json({ error: "invalid_state" }, { status: 400 });
  }

  const verifier = request.cookies.get("pkce_verifier")?.value;
  if (!verifier) {
    return NextResponse.json({ error: "missing_pkce_verifier" }, { status: 400 });
  }

  const tokenUrl = new URL("/oauth/token", issuer);
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    redirect_uri: redirectUri,
    client_id: clientId,
    code_verifier: verifier,
  });

  const tokenRes = await fetch(tokenUrl.toString(), {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body,
    cache: "no-store",
  });

  if (!tokenRes.ok) {
    return NextResponse.json(
      { error: "token_exchange_failed" },
      { status: 401 },
    );
  }

  const tokenJson = (await tokenRes.json()) as {
    id_token?: string;
    access_token?: string;
  };

  if (!tokenJson.id_token) {
    return NextResponse.json({ error: "missing_id_token" }, { status: 401 });
  }

  const jwksUrl = new URL("/oauth/jwks.json", issuer);
  const jwks = createRemoteJWKSet(jwksUrl);
  const { payload } = await jwtVerify(tokenJson.id_token, jwks, {
    issuer,
    audience: clientId,
  });

  if (!Array.isArray(payload.apps) || !payload.apps.includes(clientId)) {
    return NextResponse.json({ error: "missing_app_access" }, { status: 403 });
  }

  const session = {
    sub: String(payload.sub ?? ""),
    email: payload.email ? String(payload.email) : undefined,
    plan:
      payload.plan ? String(payload.plan) : request.cookies.get("selected_plan")?.value,
  };

  if (!session.sub) {
    return NextResponse.json({ error: "missing_sub" }, { status: 401 });
  }

  const response = NextResponse.redirect(new URL("/", request.url));
  response.cookies.set("creative_session", encodeSession(session), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 8,
  });
  response.cookies.delete("pkce_verifier");
  response.cookies.delete("oidc_state");
  response.cookies.delete("selected_plan");

  return response;
}
