"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { usd } from "@/lib/format";
import { Badge, Button, Card, Field, Input } from "./ui";
import { ConfirmDialog } from "./Modal";

interface BranchRow {
  id: string;
  name: string;
  code: string;
  startingCash: number;
  agentNumbers: string[];
  float: number;
  txnCount: number;
}

const splitNumbers = (s: string) =>
  s
    .split(/[,\n;]+/)
    .map((n) => n.trim())
    .filter(Boolean);

// One screen to run your branches: add each real branch once, and list the
// WhatsApp numbers of the people allowed to text transactions in for it.
export default function BranchesManager({ branches }: { branches: BranchRow[] }) {
  const router = useRouter();

  // ---- add form ----
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [cash, setCash] = useState("");
  const [numbers, setNumbers] = useState("");
  const [adding, setAdding] = useState(false);

  // ---- per-branch numbers editing ----
  const [editing, setEditing] = useState<string | null>(null);
  const [editNumbers, setEditNumbers] = useState("");
  const [saving, setSaving] = useState(false);

  // ---- delete ----
  const [deleting, setDeleting] = useState<BranchRow | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  async function call(method: string, body: unknown): Promise<boolean> {
    const res = await fetch("/api/branches", {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast.error(data.error || "Something went wrong");
      return false;
    }
    router.refresh();
    return true;
  }

  async function addBranch() {
    if (name.trim().length < 2) {
      toast.error("Give the branch a name first.");
      return;
    }
    setAdding(true);
    try {
      const ok = await call("POST", {
        name,
        code: code || undefined,
        startingCash: cash === "" ? 0 : Number(cash),
        agentNumbers: splitNumbers(numbers),
      });
      if (ok) {
        toast.success(`Branch "${name.trim()}" added`);
        setName("");
        setCode("");
        setCash("");
        setNumbers("");
      }
    } finally {
      setAdding(false);
    }
  }

  function startEdit(b: BranchRow) {
    setEditing(b.id);
    setEditNumbers(b.agentNumbers.join(", "));
  }

  async function saveNumbers(id: string) {
    setSaving(true);
    try {
      const ok = await call("PATCH", { id, agentNumbers: splitNumbers(editNumbers) });
      if (ok) {
        toast.success("Agent numbers saved");
        setEditing(null);
      }
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      const ok = await call("DELETE", { id: deleting.id });
      if (ok) toast.success(`Branch "${deleting.name}" removed`);
      setDeleting(null);
    } finally {
      setDeleteBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* ---- existing branches ---- */}
      {branches.length === 0 ? (
        <Card title="No branches yet">
          <p className="text-sm text-muted">
            Add your first branch below. Each branch is a place that holds cash; give it
            the WhatsApp numbers of the people who work there so their texts are
            accepted and land on the right dashboard.
          </p>
        </Card>
      ) : (
        branches.map((b) => (
          <Card key={b.id} className="!p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-fg">{b.name}</span>
                  <Badge tone="muted">{b.code}</Badge>
                </div>
                <div className="tnum mt-1 text-sm text-muted">
                  Holding {usd(b.float)} · {b.txnCount} transaction{b.txnCount === 1 ? "" : "s"}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  href={`/branches/${b.id}`}
                  className="inline-flex items-center justify-center gap-2 rounded-none bg-fg px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.12em] text-bg transition hover:opacity-90"
                >
                  Open dashboard
                </Link>
                {editing !== b.id && (
                  <Button variant="secondary" onClick={() => startEdit(b)}>
                    Edit numbers
                  </Button>
                )}
                <Button
                  variant="ghost"
                  onClick={() => setDeleting(b)}
                  disabled={b.txnCount > 0}
                  title={
                    b.txnCount > 0
                      ? "Branches with transactions cannot be removed"
                      : "Remove this branch"
                  }
                >
                  Remove
                </Button>
              </div>
            </div>

            <div className="mt-3 border-t border-border pt-3">
              {editing === b.id ? (
                <div className="space-y-2">
                  <Field
                    label="Agent WhatsApp numbers"
                    hint="Separate several numbers with commas. Texts from these numbers are accepted for this branch."
                  >
                    <Input
                      value={editNumbers}
                      onChange={(e) => setEditNumbers(e.target.value)}
                      placeholder="+263 77 123 4567, +263 78 555 0000"
                    />
                  </Field>
                  <div className="flex gap-2">
                    <Button loading={saving} onClick={() => saveNumbers(b.id)}>
                      Save numbers
                    </Button>
                    <Button variant="secondary" onClick={() => setEditing(null)}>
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : b.agentNumbers.length ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-xs font-medium text-muted">Agents:</span>
                  {b.agentNumbers.map((n) => (
                    <span
                      key={n}
                      className="tnum border border-border bg-surface-2 px-2 py-0.5 font-mono text-xs text-fg"
                    >
                      {n}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted">
                  No agent numbers yet — texts for this branch must name it (e.g.
                  &quot;{b.name} received 500 from …&quot;).
                </p>
              )}
            </div>
          </Card>
        ))
      )}

      {/* ---- add a branch ---- */}
      <Card title="Add a branch">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Branch name" hint="The name agents will use in messages">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Harare CBD" />
          </Field>
          <Field label="Short code (optional)" hint="Shown on receipts, e.g. HRE">
            <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="HRE" maxLength={5} />
          </Field>
          <Field label="Cash it starts with ($)" hint="Count the drawer and enter it">
            <Input
              type="number"
              min={0}
              value={cash}
              onChange={(e) => setCash(e.target.value)}
              placeholder="0"
            />
          </Field>
          <Field label="Agent WhatsApp numbers" hint="Separate several with commas">
            <Input
              value={numbers}
              onChange={(e) => setNumbers(e.target.value)}
              placeholder="+263 77 123 4567"
            />
          </Field>
        </div>
        <Button loading={adding} onClick={addBranch} className="mt-4">
          Add branch
        </Button>
      </Card>

      <ConfirmDialog
        open={deleting !== null}
        onCancel={() => setDeleting(null)}
        onConfirm={confirmDelete}
        title={`Remove ${deleting?.name ?? "branch"}?`}
        body="The branch disappears from every screen and its agent numbers stop being accepted. Only branches with no transactions can be removed."
        confirmLabel="Remove branch"
        busy={deleteBusy}
      />
    </div>
  );
}
