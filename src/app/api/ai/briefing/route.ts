import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getLedger } from "@/lib/store";
import { generateBriefing } from "@/lib/ai";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.role === "USER") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { kind } = await req.json().catch(() => ({}));
  const k = kind === "executive" ? "executive" : "manager";
  if (k === "executive" && user.role !== "EXECUTIVE") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { rows, metrics } = await getLedger();
  const result = await generateBriefing(k, metrics, rows);
  return NextResponse.json(result);
}
