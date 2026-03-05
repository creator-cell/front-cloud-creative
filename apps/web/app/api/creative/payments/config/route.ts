import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/session";

const coreApiUrl =
  process.env.CORE_API_URL ?? process.env.NEXT_PUBLIC_CORE_API_URL ?? "http://localhost:4007";

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.apiToken) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const currency = request.nextUrl.searchParams.get("currency") ?? "usd";
  const upstream = await fetch(
    `${coreApiUrl}/api/creative/payments/config?currency=${currency}`,
    {
      headers: { Authorization: `Bearer ${session.apiToken}` },
      cache: "no-store",
    }
  );

  if (!upstream.ok) {
    const body = await upstream.text();
    return NextResponse.json(
      { error: body || "Failed to load payment config" },
      { status: upstream.status }
    );
  }

  return NextResponse.json(await upstream.json());
}
