import { getServerSession } from "next-auth";
import { cookies } from "next/headers";
import { authOptions } from "./auth";

type MinimalSession = {
  apiToken: string;
  requiresPlan: boolean;
  user: {
    id?: string;
    email?: string;
    plan?: string;
    roles?: string[];
    name?: string;
    provider?: string;
    preferredProvider?: string;
    preferredModel?: string;
  };
};

const parseJwtPayload = (token: string): Record<string, unknown> | null => {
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

export const auth = async () => {
  const session = await getServerSession(authOptions);
  if (session) {
    return session;
  }

  const token = cookies().get("creative_session")?.value;
  if (!token) {
    return null;
  }

  const payload = parseJwtPayload(token);
  const roles = Array.isArray(payload?.roles) ? (payload?.roles as string[]) : ["user"];
  const plan = typeof payload?.plan === "string" ? payload.plan : "starter";

  return {
    apiToken: token,
    requiresPlan: plan === "free",
    user: {
      id: typeof payload?.sub === "string" ? payload.sub : undefined,
      email: typeof payload?.email === "string" ? payload.email : undefined,
      plan,
      roles,
      name: typeof payload?.name === "string" ? payload.name : undefined,
      provider: typeof payload?.provider === "string" ? payload.provider : "parent"
    }
  } as MinimalSession;
};
