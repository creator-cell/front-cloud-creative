import { NextResponse } from "next/server";
import { auth } from "@/lib/session";

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return NextResponse.json({
    name: session.user.name ?? null,
    email: session.user.email ?? null,
    plan: session.user.plan ?? "starter",
  });
}
