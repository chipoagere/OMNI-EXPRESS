"use client";

import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Logo } from "@/components/Logo";
import { Button, Field, Input, Select, Textarea } from "@/components/ui";
import { usd } from "@/lib/format";

// ============================================================
// First-run setup wizard. Four steps, one job per screen:
//   01 owner account → 02 business → 03 branches (branch phones)
//   → 04 current records (drag & drop) → open the dashboard.
// ============================================================

interface BranchLite {
  id: string;
  name: string;
  code: string;
  startingCash: number;
  agentNumbers: string[];
}

interface SettingsLite {
  businessName: string;
  omniNumber: string;
  flatFee: number;
  branchCap: number;
  flagThreshold: number;
  flagPhone: string;
}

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

const STEPS = ["Owner account", "Your business", "Branches", "Current records"];

async function postJson(url: string, body: unknown) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Something went wrong — try again.");
  return data;
}

export default function SetupWizard({
  hasAccount,
  settings,
  branches: initialBranches,
}: {
  hasAccount: boolean;
  settings: SettingsLite;
  branches: BranchLite[];
}) {
  const router = useRouter();
  const [step, setStep] = useState(hasAccount ? 1 : 0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // ---- step 1: owner account ----
  const [account, setAccount] = useState({
    name: "",
    email: "",
    password: "",
    whatsapp: "",
    nationalId: "",
  });

  // ---- step 2: business ----
  const [biz, setBiz] = useState({
    businessName: settings.businessName || "",
    omniNumber: settings.omniNumber || "",
    flatFee: String(settings.flatFee),
    flagThreshold: String(settings.flagThreshold),
    branchCap: String(settings.branchCap),
    flagPhone: settings.flagPhone || "",
  });

  // ---- step 3: branches ----
  const [branches, setBranches] = useState<BranchLite[]>(initialBranches);
  const [branchForm, setBranchForm] = useState({ name: "", startingCash: "", phones: "" });

  // ---- step 4: records ----
  const fileRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [text, setText] = useState("");
  const [fileNames, setFileNames] = useState<string[]>([]);
  const [defaultBranchId, setDefaultBranchId] = useState("");
  const [preview, setPreview] = useState<PreviewRow[] | null>(null);
  const [imported, setImported] = useState<number | null>(null);

  function go(next: number) {
    setError(null);
    setStep(next);
  }

  async function run(fn: () => Promise<void>) {
    setError(null);
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong — try again.");
    } finally {
      setBusy(false);
    }
  }

  // ---- step handlers ------------------------------------------------
  function submitAccount(e: React.FormEvent) {
    e.preventDefault();
    run(async () => {
      await postJson("/api/auth/register", account);
      router.refresh();
      go(1);
    });
  }

  function submitBusiness(e: React.FormEvent) {
    e.preventDefault();
    run(async () => {
      await postJson("/api/settings", {
        businessName: biz.businessName,
        omniNumber: biz.omniNumber,
        flatFee: Number(biz.flatFee || 0),
        flagThreshold: Number(biz.flagThreshold || 0),
        branchCap: Number(biz.branchCap || 0),
        flagPhone: biz.flagPhone,
      });
      go(2);
    });
  }

  function addBranch(e: React.FormEvent) {
    e.preventDefault();
    run(async () => {
      const data = await postJson("/api/branches", {
        name: branchForm.name,
        startingCash: Number(branchForm.startingCash || 0),
        agentNumbers: branchForm.phones
          .split(/[,;\n]/)
          .map((n) => n.trim())
          .filter(Boolean),
      });
      setBranches((prev) => [...prev, data.branch]);
      setBranchForm({ name: "", startingCash: "", phones: "" });
    });
  }

  async function removeBranch(id: string) {
    await run(async () => {
      const res = await fetch("/api/branches", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not remove that branch.");
      setBranches((prev) => prev.filter((b) => b.id !== id));
    });
  }

  const readFiles = useCallback((files: File[]) => {
    const readable = files.filter(
      (f) =>
        /\.(txt|csv|tsv|log)$/i.test(f.name) ||
        f.type.startsWith("text/") ||
        f.type === "application/vnd.ms-excel" ||
        f.type === ""
    );
    if (!readable.length) {
      setError("Drop a .txt or .csv file (export your spreadsheet as CSV first).");
      return;
    }
    Promise.all(readable.map((f) => f.text())).then((texts) => {
      setText((prev) => [prev.trim(), ...texts.map((t) => t.trim())].filter(Boolean).join("\n"));
      setFileNames((prev) => [...prev, ...readable.map((f) => f.name)]);
      setPreview(null);
      setError(null);
    });
  }, []);

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragging(false);
    readFiles(Array.from(e.dataTransfer.files));
  }

  function runPreview() {
    run(async () => {
      const data = await postJson("/api/import", {
        text,
        commit: false,
        defaultBranchId: defaultBranchId || undefined,
      });
      setPreview(data.preview);
    });
  }

  function runImport() {
    run(async () => {
      const data = await postJson("/api/import", {
        text,
        commit: true,
        defaultBranchId: defaultBranchId || undefined,
      });
      setImported(data.imported);
      setPreview(null);
    });
  }

  function finish() {
    run(async () => {
      await postJson("/api/settings", { setupComplete: true });
      router.push("/overview");
      router.refresh();
    });
  }

  const good = preview?.filter((r) => r.ok).length ?? 0;

  // ---- chrome --------------------------------------------------------
  return (
    <main className="min-h-screen bg-bg text-fg">
      <div className="mx-auto max-w-2xl px-6 py-12 sm:py-16">
        <header className="mb-10">
          <div className="flex items-center gap-3">
            <Logo className="h-7 w-7 text-fg" />
            <span className="text-sm font-bold uppercase tracking-[0.2em]">
              {biz.businessName || "OMNI EXPRESS"}
            </span>
          </div>
          <div className="mt-8 border-t border-border pt-4">
            <div className="text-xs uppercase tracking-[0.18em] text-muted">
              Setup · step {String(step + 1).padStart(2, "0")} / {STEPS.length}
            </div>
            <h1 className="mt-2 text-2xl font-medium uppercase tracking-[0.08em]">
              {STEPS[step]}
            </h1>
          </div>
          <ol className="mt-4 flex gap-1.5" aria-hidden>
            {STEPS.map((s, i) => (
              <li
                key={s}
                className={`h-0.5 flex-1 ${i <= step ? "bg-accent" : "bg-border"}`}
              />
            ))}
          </ol>
        </header>

        {/* ---- 01 · owner account ---- */}
        {step === 0 && (
          <form onSubmit={submitAccount} className="space-y-4">
            <p className="text-sm leading-relaxed text-muted">
              This install is brand new. Start by creating the executive account —
              it owns the system, finishes this setup, and can add managers and
              clerks later.
            </p>
            <Field label="Full name">
              <Input
                required
                value={account.name}
                onChange={(e) => setAccount({ ...account, name: e.target.value })}
                placeholder="e.g. Nyasha Dube"
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Email">
                <Input
                  type="email"
                  required
                  value={account.email}
                  onChange={(e) => setAccount({ ...account, email: e.target.value })}
                  placeholder="you@example.com"
                />
              </Field>
              <Field label="Password" hint="At least 6 characters.">
                <Input
                  type="password"
                  required
                  value={account.password}
                  onChange={(e) => setAccount({ ...account, password: e.target.value })}
                />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Your WhatsApp number">
                <Input
                  required
                  value={account.whatsapp}
                  onChange={(e) => setAccount({ ...account, whatsapp: e.target.value })}
                  placeholder="+263 77 000 0000"
                />
              </Field>
              <Field label="National ID number">
                <Input
                  required
                  value={account.nationalId}
                  onChange={(e) => setAccount({ ...account, nationalId: e.target.value })}
                  placeholder="63-2145789K47"
                />
              </Field>
            </div>
            {error && <p className="text-sm text-accent">{error}</p>}
            <Button type="submit" loading={busy} className="w-full">
              Create the executive account
            </Button>
          </form>
        )}

        {/* ---- 02 · business ---- */}
        {step === 1 && (
          <form onSubmit={submitBusiness} className="space-y-4">
            <p className="text-sm leading-relaxed text-muted">
              These apply across every branch and can be changed any time in
              Settings.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Business name">
                <Input
                  required
                  value={biz.businessName}
                  onChange={(e) => setBiz({ ...biz, businessName: e.target.value })}
                />
              </Field>
              <Field
                label="Central WhatsApp number"
                hint="The number branches text transactions to."
              >
                <Input
                  value={biz.omniNumber}
                  onChange={(e) => setBiz({ ...biz, omniNumber: e.target.value })}
                  placeholder="+263 78 401 5494"
                />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Fee per deposit ($)">
                <Input
                  type="number"
                  min="0"
                  step="0.5"
                  required
                  value={biz.flatFee}
                  onChange={(e) => setBiz({ ...biz, flatFee: e.target.value })}
                />
              </Field>
              <Field label="Flag anything above ($)">
                <Input
                  type="number"
                  min="0"
                  required
                  value={biz.flagThreshold}
                  onChange={(e) => setBiz({ ...biz, flagThreshold: e.target.value })}
                />
              </Field>
              <Field label="Branch cash cap ($)">
                <Input
                  type="number"
                  min="0"
                  required
                  value={biz.branchCap}
                  onChange={(e) => setBiz({ ...biz, branchCap: e.target.value })}
                />
              </Field>
            </div>
            <Field
              label="Alerts number (optional)"
              hint="Flagged transactions are reported to this number."
            >
              <Input
                value={biz.flagPhone}
                onChange={(e) => setBiz({ ...biz, flagPhone: e.target.value })}
                placeholder="+263 77 000 0000"
              />
            </Field>
            {error && <p className="text-sm text-accent">{error}</p>}
            <Button type="submit" loading={busy} className="w-full">
              Save and continue
            </Button>
          </form>
        )}

        {/* ---- 03 · branches ---- */}
        {step === 2 && (
          <div className="space-y-6">
            <p className="text-sm leading-relaxed text-muted">
              Add each place your business holds cash. Every phone number you
              register belongs to the <span className="text-fg">branch</span>, not to a
              person — any WhatsApp message sent from a branch phone is recorded to
              that branch automatically.
            </p>

            {branches.length > 0 && (
              <ul className="divide-y divide-border border border-border">
                {branches.map((b) => (
                  <li key={b.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <div className="text-sm font-medium">
                        {b.name}{" "}
                        <span className="text-xs uppercase tracking-wide text-muted">
                          · {b.code}
                        </span>
                      </div>
                      <div className="mt-0.5 truncate text-xs text-muted">
                        Opens with {usd(b.startingCash)}
                        {b.agentNumbers.length
                          ? ` · branch phone ${b.agentNumbers.join(", ")}`
                          : " · no branch phone yet"}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeBranch(b.id)}
                      className="shrink-0 text-xs uppercase tracking-wide text-muted underline-offset-4 hover:text-fg hover:underline"
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <form onSubmit={addBranch} className="space-y-4 border border-border bg-surface p-5">
              <div className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
                Add a branch
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Branch name">
                  <Input
                    required
                    value={branchForm.name}
                    onChange={(e) => setBranchForm({ ...branchForm, name: e.target.value })}
                    placeholder="e.g. Pomona"
                  />
                </Field>
                <Field label="Cash it opens with ($)">
                  <Input
                    type="number"
                    min="0"
                    value={branchForm.startingCash}
                    onChange={(e) =>
                      setBranchForm({ ...branchForm, startingCash: e.target.value })
                    }
                    placeholder="0"
                  />
                </Field>
              </div>
              <Field
                label="Branch phone number(s)"
                hint="The WhatsApp number(s) this branch texts from. Separate several with commas."
              >
                <Input
                  value={branchForm.phones}
                  onChange={(e) => setBranchForm({ ...branchForm, phones: e.target.value })}
                  placeholder="+263 77 000 0000, +263 71 000 0000"
                />
              </Field>
              {error && <p className="text-sm text-accent">{error}</p>}
              <Button type="submit" variant="secondary" loading={busy}>
                Add branch
              </Button>
            </form>

            <div className="flex items-center justify-between border-t border-border pt-4">
              <button
                type="button"
                onClick={() => go(1)}
                className="text-xs uppercase tracking-wide text-muted underline-offset-4 hover:text-fg hover:underline"
              >
                Back
              </button>
              <Button onClick={() => go(3)} disabled={branches.length === 0}>
                {branches.length === 0 ? "Add at least one branch" : "Continue"}
              </Button>
            </div>
          </div>
        )}

        {/* ---- 04 · current records ---- */}
        {step === 3 && (
          <div className="space-y-6">
            <p className="text-sm leading-relaxed text-muted">
              Bring the business up to date: drop in your current records so
              balances start from where you really are. A CSV export of your
              spreadsheet works, and so do plain lines like{" "}
              <span className="font-mono text-xs text-fg">
                2026-07-01 Pomona - John Doe deposited 500
              </span>
              . You can also skip this and import later.
            </p>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
              onClick={() => fileRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === "Enter" && fileRef.current?.click()}
              className={`grid cursor-pointer place-items-center border border-dashed px-6 py-10 text-center transition-colors ${
                dragging ? "border-accent bg-surface-2" : "border-border bg-surface hover:bg-surface-2"
              }`}
            >
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="mb-3 text-muted"
              >
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5-5 5 5M12 5v12" />
              </svg>
              <div className="text-sm font-medium">
                {dragging ? "Drop it here" : "Drag & drop your records"}
              </div>
              <div className="mt-1 text-xs text-muted">
                .csv or .txt — or click to choose a file
              </div>
              {fileNames.length > 0 && (
                <div className="mt-3 text-xs text-accent">{fileNames.join(" · ")}</div>
              )}
              <input
                ref={fileRef}
                type="file"
                multiple
                accept=".txt,.csv,.tsv,text/plain,text/csv"
                className="hidden"
                onChange={(e) => {
                  readFiles(Array.from(e.target.files ?? []));
                  e.target.value = "";
                }}
              />
            </div>

            <Field label="Or paste / edit the lines" hint="One transaction per line.">
              <Textarea
                rows={6}
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  setPreview(null);
                }}
                placeholder={"Matimbe - Tendai Moyo deposited 1000\n2026-05-12 Godwin: Mary Sithole collected 300"}
                className="font-mono !text-xs"
              />
            </Field>

            <Field
              label="If a line names no branch, record it at"
              hint="Lines that name a branch always go to that branch."
            >
              <Select
                value={defaultBranchId}
                onChange={(e) => setDefaultBranchId(e.target.value)}
              >
                <option value="">— skip lines with no branch —</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </Select>
            </Field>

            {preview && (
              <div className="border border-border">
                <div className="border-b border-border bg-surface-2 px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted">
                  Preview — {good} of {preview.length} lines readable · nothing saved yet
                </div>
                <div className="ledger-scroll overflow-x-auto">
                  <table className="w-full min-w-[560px] text-left text-sm">
                    <tbody>
                      {preview.map((r, i) => (
                        <tr key={i} className="border-b border-border/60 last:border-0">
                          <td className="px-3 py-1.5 text-xs uppercase tracking-wide">
                            {r.ok ? (
                              <span className={r.kind === "deposit" ? "text-fg" : "text-accent"}>
                                {r.kind === "deposit" ? "Deposit" : "Collection"}
                              </span>
                            ) : (
                              <span className="text-muted">Unreadable</span>
                            )}
                          </td>
                          <td className="px-3 py-1.5">{r.ok ? (r.branchName ?? "—") : ""}</td>
                          <td className="max-w-[200px] truncate px-3 py-1.5" title={r.line}>
                            {r.ok ? (r.customer ?? "—") : <span className="text-xs text-muted">{r.error}</span>}
                          </td>
                          <td className="tnum px-3 py-1.5 text-right">
                            {r.amount !== undefined ? usd(r.amount) : ""}
                          </td>
                          <td className="tnum px-3 py-1.5 text-xs text-muted">
                            {r.ok ? (r.dateISO ?? "today") : ""}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {imported !== null && (
              <p className="border border-border bg-surface-2 px-4 py-3 text-sm">
                {imported} transaction{imported === 1 ? "" : "s"} imported. You can add
                more, or finish setup.
              </p>
            )}

            {error && <p className="text-sm text-accent">{error}</p>}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
              <button
                type="button"
                onClick={() => go(2)}
                className="text-xs uppercase tracking-wide text-muted underline-offset-4 hover:text-fg hover:underline"
              >
                Back
              </button>
              <div className="flex flex-wrap items-center gap-2">
                {text.trim() && !preview && (
                  <Button variant="secondary" loading={busy} onClick={runPreview}>
                    Preview first
                  </Button>
                )}
                {preview && good > 0 && (
                  <Button loading={busy} onClick={runImport}>
                    Import {good} transaction{good === 1 ? "" : "s"}
                  </Button>
                )}
                <Button
                  variant={imported ? "primary" : "secondary"}
                  loading={busy}
                  onClick={finish}
                >
                  {imported ? "Finish setup" : "Skip for now & finish"}
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
