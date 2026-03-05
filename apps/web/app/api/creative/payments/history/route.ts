import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/session";

const coreApiUrl =
  process.env.CORE_API_URL ?? process.env.NEXT_PUBLIC_CORE_API_URL ?? "http://localhost:4007";

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.apiToken) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const search = request.nextUrl.searchParams.toString();
  const upstream = await fetch(
    `${coreApiUrl}/api/creative/payments/history${search ? `?${search}` : ""}`,
    {
      headers: { Authorization: `Bearer ${session.apiToken}` },
      cache: "no-store",
    }
  );

  if (!upstream.ok) {
    const errBody = await upstream.text();
    return NextResponse.json(
      { error: errBody || "Failed to load payment history" },
      { status: upstream.status }
    );
  }

  return NextResponse.json(await upstream.json());
}
