import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

// Public on purpose and returns no data beyond the provider name. A scheduled job calls it as an uptime check.
export async function GET() {
  const db = process.env.DATABASE_URL?.includes("neon.tech") ? "neon" : "supabase";
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({ ok: true, db });
  } catch {
    return NextResponse.json({ ok: false, db }, { status: 503 });
  }
}
