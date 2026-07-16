"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Badge, Card, Select } from "./ui";

interface ClerkRow {
  id: string;
  name: string;
  email: string;
  whatsapp: string;
  branchId: string | null;
  idVerified: boolean;
}

interface BranchOption {
  id: string;
  name: string;
}

// The missing link: every clerk account picks the branch it runs. A clerk with
// no branch sees an empty console, so unassigned clerks are called out first.
export default function TeamManager({
  clerks,
  branches,
}: {
  clerks: ClerkRow[];
  branches: BranchOption[];
}) {
  const router = useRouter();
  const [savingId, setSavingId] = useState<string | null>(null);

  async function assign(clerk: ClerkRow, branchId: string) {
    setSavingId(clerk.id);
    try {
      const res = await fetch("/api/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: clerk.id, branchId: branchId || null }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Could not save the assignment");
        return;
      }
      const branchName = branches.find((b) => b.id === branchId)?.name;
      toast.success(
        branchName ? `${clerk.name} now runs ${branchName}` : `${clerk.name} unassigned`
      );
      router.refresh();
    } finally {
      setSavingId(null);
    }
  }

  const unassigned = clerks.filter((c) => !c.branchId).length;

  return (
    <Card
      title="Clerks"
      action={
        unassigned > 0 ? (
          <Badge tone="ink">
            {unassigned} waiting for a branch
          </Badge>
        ) : undefined
      }
    >
      {clerks.length === 0 ? (
        <p className="text-sm text-muted">
          No clerk accounts yet. Clerks create their own account on the register
          page; once they do, they appear here so you can put them on a branch.
        </p>
      ) : (
        <div className="space-y-3">
          {clerks.map((c) => (
            <div
              key={c.id}
              className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-3 last:border-b-0 last:pb-0"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-fg">{c.name}</span>
                  {!c.branchId && <Badge tone="outline">No branch</Badge>}
                </div>
                <div className="mt-0.5 truncate text-xs text-muted">
                  {c.email}
                  {c.whatsapp ? ` · ${c.whatsapp}` : ""}
                </div>
              </div>
              <Select
                aria-label={`Branch for ${c.name}`}
                value={c.branchId ?? ""}
                disabled={savingId === c.id}
                onChange={(e) => assign(c, e.target.value)}
                className="max-w-[220px]"
              >
                <option value="">Not assigned yet</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </Select>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
