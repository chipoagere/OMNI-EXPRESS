"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { usd } from "@/lib/format";
import { Badge, Button, Card, Field, Select, Textarea } from "./ui";

interface PreviewRow {
  line: string;
  ok: boolean;
  error?: string;
  kind?: "deposit" | "collection";
  branchName?: string;
  customer?: string;
  collector?: string | null;
  amount?: number;
  dateISO?: string | null;
}

// Bring previous records in: paste lines from old WhatsApp exports, notebooks
// or a spreadsheet, check the preview, then import in one go.
export default function ImportPanel({
  branches,
}: {
  branches: { id: string; name: string }[];
}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [branchId, setBranchId] = useState("");
  const [preview, setPreview] = useState<PreviewRow[] | null>(null);
  const [busy, setBusy] = useState<"preview" | "commit" | null>(null);

  async function post(commit: boolean) {
    const res = await fetch("/api/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, commit, defaultBranchId: branchId || undefined }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Import failed");
    return data;
  }

  async function runPreview() {
    if (!text.trim()) {
      toast.error("Paste some lines first.");
      return;
    }
    setBusy("preview");
    try {
      const data = await post(false);
      setPreview(data.preview);
      if (data.unreadable > 0) {
        toast.warning(`${data.readable} readable, ${data.unreadable} skipped — check the preview.`);
      } else {
        toast.success(`All ${data.readable} lines read. Review, then import.`);
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Import failed");
    } finally {
      setBusy(null);
    }
  }

  async function runImport() {
    setBusy("commit");
    try {
      const data = await post(true);
      toast.success(
        `Imported ${data.imported} transaction${data.imported === 1 ? "" : "s"}` +
          (data.skipped ? ` (${data.skipped} unreadable lines skipped)` : "")
      );
      setText("");
      setPreview(null);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Import failed");
    } finally {
      setBusy(null);
    }
  }

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setText(String(reader.result ?? ""));
      setPreview(null);
      toast.success(`Loaded ${file.name} — press Preview.`);
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  const good = preview?.filter((r) => r.ok).length ?? 0;

  return (
    <div className="space-y-4">
      <Card title="Paste or upload previous records" action={<Badge tone="muted">AI reads them</Badge>}>
        <p className="mb-3 text-sm text-muted">
          One transaction per line, the same way you would text it — e.g.{" "}
          <span className="font-mono text-xs">Pomona - John Doe deposited 8000</span> or{" "}
          <span className="font-mono text-xs">2026-05-12 Godwin: Mary collected 300</span>.
          A spreadsheet CSV with a header row (branch, type, customer, amount, date) also works.
        </p>
        <div className="mb-3 grid gap-3 sm:grid-cols-2">
          <Field
            label="If a line names no branch, use"
            hint="Lines that name a branch always go to that branch"
          >
            <Select value={branchId} onChange={(e) => setBranchId(e.target.value)}>
              <option value="">— skip lines with no branch —</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Or upload a file" hint=".txt or .csv, up to 2,000 lines per batch">
            <input
              ref={fileRef}
              type="file"
              accept=".txt,.csv,text/plain,text/csv"
              onChange={onFile}
              className="w-full cursor-pointer border border-border bg-surface px-3 py-1.5 text-sm text-muted file:mr-3 file:cursor-pointer file:border-0 file:bg-surface-2 file:px-3 file:py-1 file:text-sm file:font-medium file:text-fg"
            />
          </Field>
        </div>
        <Textarea
          rows={8}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setPreview(null);
          }}
          placeholder={"Matimbe - Tendai Moyo deposited 1000\n2026-05-12 Godwin: Mary Sithole collected 300"}
          className="font-mono !text-xs"
        />
        <div className="mt-3 flex gap-2">
          <Button loading={busy === "preview"} onClick={runPreview} variant="secondary">
            Preview — nothing is saved yet
          </Button>
          {preview && good > 0 && (
            <Button loading={busy === "commit"} onClick={runImport}>
              Import {good} transaction{good === 1 ? "" : "s"}
            </Button>
          )}
        </div>
      </Card>

      {preview && (
        <Card title={`Preview — ${good} of ${preview.length} lines readable`}>
          <div className="ledger-scroll overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs uppercase tracking-wide text-muted">
                  <th className="px-2 py-2">Line</th>
                  <th className="px-2 py-2">Reads as</th>
                  <th className="px-2 py-2">Branch</th>
                  <th className="px-2 py-2">Customer</th>
                  <th className="px-2 py-2 text-right">Amount</th>
                  <th className="px-2 py-2">Date</th>
                </tr>
              </thead>
              <tbody>
                {preview.map((r, i) => (
                  <tr key={i} className={`border-b border-border/60 ${r.ok ? "" : "row-flagged"}`}>
                    <td className="max-w-[220px] truncate px-2 py-1.5 font-mono text-xs text-muted" title={r.line}>
                      {r.line}
                    </td>
                    <td className="px-2 py-1.5">
                      {r.ok ? (
                        <Badge tone={r.kind === "deposit" ? "muted" : "outline"}>
                          {r.kind === "deposit" ? "+ Deposit" : "− Collection"}
                        </Badge>
                      ) : (
                        <span className="text-xs text-accent">{r.error}</span>
                      )}
                    </td>
                    <td className="px-2 py-1.5">{r.branchName ?? "—"}</td>
                    <td className="px-2 py-1.5">
                      {r.customer ?? "—"}
                      {r.collector && r.collector !== r.customer ? (
                        <span className="text-xs text-muted"> · picked up by {r.collector}</span>
                      ) : null}
                    </td>
                    <td className="tnum px-2 py-1.5 text-right">
                      {r.amount !== undefined ? usd(r.amount) : "—"}
                    </td>
                    <td className="tnum px-2 py-1.5 text-xs">{r.dateISO ?? "today"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
