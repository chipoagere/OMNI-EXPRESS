"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button, Card } from "./ui";
import { ConfirmDialog } from "./Modal";

// The one destructive control in the app, kept far from everything else.
export default function DangerZone() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function reset() {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: "START FRESH" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not reset");
      toast.success("Fresh start — add your real branches next.");
      setOpen(false);
      router.push("/branches");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not reset");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="Start fresh">
      <p className="text-sm text-muted">
        Remove every branch, customer, transaction and demo account, keeping only your
        own login. Do this once before going live, then add your real branches on the
        Branches page.
      </p>
      <Button variant="danger" className="mt-4" onClick={() => setOpen(true)}>
        Delete all data & start fresh
      </Button>
      <ConfirmDialog
        open={open}
        onCancel={() => setOpen(false)}
        onConfirm={reset}
        title="Delete everything and start fresh?"
        body="All branches, customers, transactions and other accounts are permanently deleted. Only your own login remains. This cannot be undone."
        confirmLabel="Yes, delete everything"
        busy={busy}
      />
    </Card>
  );
}
