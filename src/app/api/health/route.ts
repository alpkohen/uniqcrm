import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

// Public on purpose and returns no data beyond the provider name. A scheduled job calls it as an uptime check.
export async function GET() {
  const db = process.env.DATABASE_URL?.includes("neon.tech") ? "neon" : "supabase";
  try {
    // Also fails when the database is missing a column the code expects (schema changes are applied by hand).
    await prisma.deal.findFirst({ select: { leadFor: true, leadSentAt: true } });
    return NextResponse.json({ ok: true, db, schema: "leads" });
  } catch {
    return NextResponse.json({ ok: false, db }, { status: 503 });
  }
}
