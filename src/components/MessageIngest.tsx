"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { usd } from "@/lib/format";
import { Badge, Button, Card, Field, Select, Textarea } from "./ui";

const exampleLines = (branchNames: string[]) => {
  const b = (i: number) => branchNames[i % Math.max(branchNames.length, 1)] ?? "Branch";
  return [
    `${b(0)} received 1000 from Tendai Moyo`,
    `${b(1)} deposit 500 Rufaro Manyama`,
    `${b(2)} Winnet Chisare collected 300`,
  ];
};

export default function MessageIngest({
  branches,
}: {
  branches: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [branchId, setBranchId] = useState(branches[0]?.id ?? "");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function send() {
    if (!msg.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/webhook/whatsapp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: msg, branchId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not read that message");
      const t = data.tx;
      const by = data.interpretation?.source === "openrouter" ? "AI understood" : "Read";
      const at = data.branchName ? ` → ${data.branchName}` : "";
      toast.success(
        `${by}: ${t.kind === "deposit" ? "Deposit" : "Collection"} ${usd(t.amount)} · ${data.customerName ?? "customer"}${at}`
      );
      setMsg("");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not read that message");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="Messages to your phone" action={<Badge tone="accent">AI reads it</Badge>}>
      <p className="mb-3 text-xs text-muted">
        When someone texts the OMNI number, type it here. Start with the branch name, then the
        message &mdash; OMNI reads the branch, name and amount and turns it into a deposit (or a
        payout for &quot;collected&quot;) on that branch&apos;s dashboard.
      </p>
      <Field label="Default branch (used only if the message doesn't name one)">
        <Select value={branchId} onChange={(e) => setBranchId(e.target.value)}>
          {branches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </Select>
      </Field>
      <div className="mt-3">
        <Textarea
          rows={2}
          placeholder={`${branches[0]?.name ?? "Branch"} received 1000 from Tendai Moyo`}
          value={msg}
          onChange={(e) => setMsg(e.target.value)}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
              e.preventDefault();
              send();
            }
          }}
        />
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {exampleLines(branches.map((b) => b.name)).map((ex) => (
          <button
            key={ex}
            type="button"
            onClick={() => setMsg(ex)}
            className="rounded-none border border-border bg-surface-2 px-2 py-1 text-xs text-muted transition-colors hover:text-fg"
          >
            {ex}
          </button>
        ))}
      </div>
      <Button loading={busy} onClick={send} className="mt-3 w-full">
        Record message
      </Button>
    </Card>
  );
}
