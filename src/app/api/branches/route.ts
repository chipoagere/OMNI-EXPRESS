import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createBranch, deleteBranch, getBranches, updateBranch } from "@/lib/store";

// Branch management: add real branches and register each one's agent WhatsApp
// numbers (the numbers allowed to text transactions in). Manager/owner only.

async function requireManager() {
  const user = await getCurrentUser();
  if (!user || user.role === "USER") return null;
  return user;
}

export async function GET() {
  const user = await requireManager();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  return NextResponse.json({ branches: await getBranches() });
}

export async function POST(req: Request) {
  const user = await requireManager();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });

  const body = await req.json().catch(() => ({}));
  const name = String(body.name ?? "").trim();
  if (name.length < 2) {
    return NextResponse.json({ error: "Give the branch a name." }, { status: 400 });
  }
  const startingCash = Number(body.startingCash ?? 0);
  if (!Number.isFinite(startingCash) || startingCash < 0) {
    return NextResponse.json({ error: "Starting cash must be zero or more." }, { status: 400 });
  }
  const branch = await createBranch({
    name,
    code: body.code ? String(body.code) : undefined,
    startingCash,
    agentNumbers: Array.isArray(body.agentNumbers) ? body.agentNumbers.map(String) : [],
  });
  return NextResponse.json({ ok: true, branch });
}

export async function PATCH(req: Request) {
  const user = await requireManager();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });

  const body = await req.json().catch(() => ({}));
  const id = String(body.id ?? "");
  const patch: Parameters<typeof updateBranch>[1] = {};
  if (body.name !== undefined) patch.name = String(body.name);
  if (body.code !== undefined) patch.code = String(body.code);
  if (body.startingCash !== undefined) {
    const n = Number(body.startingCash);
    if (!Number.isFinite(n) || n < 0) {
      return NextResponse.json({ error: "Starting cash must be zero or more." }, { status: 400 });
    }
    patch.startingCash = n;
  }
  if (body.cap !== undefined) patch.cap = body.cap === null ? null : Number(body.cap);
  if (body.agentNumbers !== undefined) {
    patch.agentNumbers = Array.isArray(body.agentNumbers) ? body.agentNumbers.map(String) : [];
  }
  const branch = await updateBranch(id, patch);
  if (!branch) return NextResponse.json({ error: "Branch not found." }, { status: 404 });
  return NextResponse.json({ ok: true, branch });
}

export async function DELETE(req: Request) {
  const user = await requireManager();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });

  const body = await req.json().catch(() => ({}));
  const res = await deleteBranch(String(body.id ?? ""));
  if (!res.ok) return NextResponse.json({ error: res.error }, { status: 400 });
  return NextResponse.json({ ok: true });
}
