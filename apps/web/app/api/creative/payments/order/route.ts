import { NextResponse } from "next/server";
import { auth } from "@/lib/session";

const coreApiUrl =
  process.env.CORE_API_URL ?? process.env.NEXT_PUBLIC_CORE_API_URL ?? "http://localhost:4007";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.apiToken) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.text();
  const upstream = await fetch(`${coreApiUrl}/api/creative/payments/order`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${session.apiToken}`,
    },
    body,
  });

  if (!upstream.ok) {
    const errBody = await upstream.text();
    return NextResponse.json(
      { error: errBody || "Failed to create payment order" },
      { status: upstream.status }
    );
  }

  return NextResponse.json(await upstream.json());
}
