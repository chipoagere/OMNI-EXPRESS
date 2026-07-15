"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Settings } from "@/lib/types";
import { Button, Card, Field, Input } from "./ui";

export default function SettingsForm({ initial }: { initial: Settings }) {
  const router = useRouter();
  const [s, setS] = useState(initial);
  const [busy, setBusy] = useState(false);

  const num = (v: string) => (v === "" ? 0 : Number(v));

  async function save() {
    setBusy(true);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(s),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save");
      toast.success("Settings saved");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="Rules & limits">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Business name" hint="Shown across the app and on receipts">
          <Input
            value={s.businessName}
            onChange={(e) => setS({ ...s, businessName: e.target.value })}
          />
        </Field>
        <Field label="The OMNI WhatsApp number" hint="The number agents text transactions to">
          <Input
            value={s.omniNumber}
            onChange={(e) => setS({ ...s, omniNumber: e.target.value })}
            placeholder="+263 77 000 0000"
          />
        </Field>
        <Field label="Fee per deposit ($)" hint="Kept by the business on each deposit">
          <Input
            type="number"
            min={0}
            value={s.flatFee}
            onChange={(e) => setS({ ...s, flatFee: num(e.target.value) })}
          />
        </Field>
        <Field label="Most cash a branch may hold ($)" hint="Branches over this are flagged">
          <Input
            type="number"
            min={0}
            value={s.branchCap}
            onChange={(e) => setS({ ...s, branchCap: num(e.target.value) })}
          />
        </Field>
        <Field label="Flag transactions above ($)" hint="Big transactions get reported">
          <Input
            type="number"
            min={0}
            value={s.flagThreshold}
            onChange={(e) => setS({ ...s, flagThreshold: num(e.target.value) })}
          />
        </Field>
        <Field label="Number that gets flag alerts" hint="Everyone answers this phone">
          <Input
            value={s.flagPhone}
            onChange={(e) => setS({ ...s, flagPhone: e.target.value })}
          />
        </Field>
      </div>
      <Button loading={busy} onClick={save} className="mt-4">
        Save settings
      </Button>
    </Card>
  );
}
