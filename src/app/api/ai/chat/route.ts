import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getLedger } from "@/lib/store";
import { answerInsight } from "@/lib/ai";

// Live insights over the bank's data for clerks, managers and the owner.
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { question } = await req.json().catch(() => ({}));
  const q = String(question ?? "").trim();
  if (!q) return NextResponse.json({ error: "Ask a question first." }, { status: 400 });

  const result = await answerInsight(q, await getLedger());
  return NextResponse.json(result);
}
