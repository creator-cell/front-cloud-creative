import { NextResponse } from "next/server";
import { auth } from "@/lib/session";

const apiBaseUrl =
  process.env.API_BASE_URL ?? process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4004";

export type RecentChat = {
  conversationId: string | null;
  title: string;
  createdAt: string;
};

export async function GET() {
  const session = await auth();
  if (!session?.apiToken) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const upstream = await fetch(`${apiBaseUrl}/v1/chat/turns?limit=50`, {
    headers: { Authorization: `Bearer ${session.apiToken}` },
    cache: "no-store",
  });

  if (!upstream.ok) {
    return NextResponse.json({ recents: [] });
  }

  const data = (await upstream.json()) as {
    turns: Array<{
      turnId: string;
      conversationId?: string | null;
      userMessage: string;
      createdAt: string;
    }>;
  };

  // Group by conversationId, keep the earliest turn per conversation as the title
  const seen = new Map<string, RecentChat>();
  for (const turn of data.turns) {
    const key = turn.conversationId ?? turn.turnId;
    if (!seen.has(key)) {
      const raw = turn.userMessage ?? "";
      const title = raw.length > 50 ? `${raw.slice(0, 50)}…` : raw || "Untitled chat";
      seen.set(key, { conversationId: turn.conversationId ?? null, title, createdAt: turn.createdAt });
    }
  }

  // Most recent first, limit to 8
  const recents: RecentChat[] = Array.from(seen.values())
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 8);

  return NextResponse.json({ recents });
}
