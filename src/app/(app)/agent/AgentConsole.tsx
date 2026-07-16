"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  PageHeader,
  Select,
  StatusBadge,
} from "@/components/ui";
import Modal from "@/components/Modal";
import LedgerTable from "@/components/LedgerTable";
import AiChat from "@/components/AiChat";
import { ProcessedTransaction } from "@/lib/types";
import type { IdScanResult } from "@/lib/ai";
import { signedUsd, usd } from "@/lib/format";
import { authenticatePasskey, registerPasskey } from "@/lib/webauthn-client";
import { fileToScaledDataUrl } from "@/lib/image-client";

interface AgentUser {
  name: string;
  email: string;
  whatsapp: string;
  nationalId: string;
  hasPasskey: boolean;
  passkeyCount: number;
  idVerified: boolean;
}
interface BranchInfo {
  id: string;
  name: string;
  float: number;
  cap: number;
  overCap: boolean;
  negative: boolean;
  cashIn: number;
  cashOut: number;
}
interface CustomerLite {
  id: string;
  name: string;
  balance: number;
}
interface BranchLite {
  id: string;
  name: string;
}

type Action = "deposit" | "collect" | "transfer" | null;
type VMethod = "password" | "passkey" | "document";

export default function AgentConsole({
  user,
  branch,
  customers,
  branches,
  mine,
}: {
  user: AgentUser;
  branch: BranchInfo;
  customers: CustomerLite[];
  branches: BranchLite[];
  mine: ProcessedTransaction[];
}) {
  const router = useRouter();

  const [action, setAction] = useState<Action>(null);
  const [busy, setBusy] = useState(false);

  // deposit form
  const [depName, setDepName] = useState("");
  const [depAmt, setDepAmt] = useState("");
  // collect form
  const [colName, setColName] = useState("");
  const [colCollector, setColCollector] = useState("");
  const [colAmt, setColAmt] = useState("");
  // transfer form
  const [trfTo, setTrfTo] = useState(branches[0]?.id ?? "");
  const [trfAmt, setTrfAmt] = useState("");

  // receipt after a deposit
  const [receipt, setReceipt] = useState<{ id: string; name: string; credited: number } | null>(null);

  // account security
  const [registering, setRegistering] = useState(false);
  const [onboardScanning, setOnboardScanning] = useState(false);
  const onboardFileRef = useRef<HTMLInputElement>(null);

  // verification (authorize a collection)
  const [target, setTarget] = useState<ProcessedTransaction | null>(null);
  const [vmethod, setVmethod] = useState<VMethod>("password");
  const [password, setPassword] = useState("");
  const [scanResult, setScanResult] = useState<IdScanResult | null>(null);
  const modalFileRef = useRef<HTMLInputElement>(null);

  const pending = useMemo(
    () => mine.filter((r) => r.kind === "collection" && !r.verified),
    [mine]
  );

  const colAvailable = useMemo(() => {
    const c = customers.find((x) => x.name.toLowerCase() === colName.trim().toLowerCase());
    return c?.balance ?? null;
  }, [customers, colName]);

  function resetForms() {
    setDepName("");
    setDepAmt("");
    setColName("");
    setColCollector("");
    setColAmt("");
    setTrfAmt("");
  }

  async function post(url: string, body: unknown) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Something went wrong");
    return data;
  }

  async function submitDeposit() {
    const amt = Number(depAmt);
    if (!depName.trim() || !(amt > 0)) return;
    setBusy(true);
    try {
      const data = await post("/api/tx/deposit", { customerName: depName, amount: amt });
      setReceipt({ id: data.tx.id, name: depName.trim(), credited: data.credited });
      toast.success(`Deposit taken · ${usd(amt)} for ${depName.trim()}`);
      setAction(null);
      resetForms();
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Deposit failed");
    } finally {
      setBusy(false);
    }
  }

  async function submitCollect() {
    const amt = Number(colAmt);
    if (!colName.trim() || !(amt > 0)) return;
    setBusy(true);
    try {
      await post("/api/tx/collect", {
        customerName: colName,
        collectorName: colCollector,
        amount: amt,
      });
      toast.success(`Payout ready · confirm the collector's ID below to release ${usd(amt)}`);
      setAction(null);
      resetForms();
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Payout failed");
    } finally {
      setBusy(false);
    }
  }

  async function submitTransfer() {
    const amt = Number(trfAmt);
    if (!trfTo || !(amt > 0)) return;
    setBusy(true);
    try {
      const data = await post("/api/tx/transfer", { toBranchId: trfTo, amount: amt });
      toast.success(`Sent ${usd(amt)} to ${data.toBranch}`);
      setAction(null);
      resetForms();
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Transfer failed");
    } finally {
      setBusy(false);
    }
  }

  async function doRegisterPasskey() {
    setRegistering(true);
    try {
      await registerPasskey();
      toast.success("Passkey registered on this device.");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Passkey registration failed");
    } finally {
      setRegistering(false);
    }
  }

  async function onOnboardId(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setOnboardScanning(true);
    try {
      const image = await fileToScaledDataUrl(file);
      const res = await fetch("/api/verify/id-scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image }),
      });
      const data = (await res.json()) as IdScanResult;
      if (data.ok) {
        toast.success(data.message);
        router.refresh();
      } else toast.error(data.message);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "ID scan failed");
    } finally {
      setOnboardScanning(false);
    }
  }

  function openVerify(tx: ProcessedTransaction) {
    setTarget(tx);
    setVmethod("password");
    setPassword("");
    setScanResult(null);
  }

  async function doPasswordVerify() {
    if (!target || password.trim().length < 4) return;
    setBusy(true);
    try {
      await post("/api/tx/verify", { id: target.id, password });
      toast.success(`Released ${usd(target.amount)} to ${target.collectorName ?? "collector"}`);
      setTarget(null);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Verification failed");
    } finally {
      setBusy(false);
    }
  }

  async function doBiometricVerify() {
    if (!target) return;
    setBusy(true);
    try {
      await authenticatePasskey(target.id);
      toast.success(`Released ${usd(target.amount)} with biometric`);
      setTarget(null);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Biometric verification failed");
    } finally {
      setBusy(false);
    }
  }

  async function onModalId(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !target) return;
    setBusy(true);
    setScanResult(null);
    try {
      const image = await fileToScaledDataUrl(file);
      const res = await fetch("/api/verify/id-scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image, txId: target.id }),
      });
      const data = (await res.json()) as IdScanResult;
      setScanResult(data);
      if (data.ok) {
        toast.success(`Released ${usd(target.amount)} after ID check`);
        router.refresh();
      } else toast.error(data.message);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "ID scan failed");
    } finally {
      setBusy(false);
    }
  }

  const canPayOut = branch.float;

  return (
    <>
      <PageHeader title={`${branch.name} branch`} subtitle={`Signed in as ${user.name}.`}>
        {branch.negative ? (
          <Badge tone="ink">Out of cash</Badge>
        ) : branch.overCap ? (
          <Badge tone="ink">Over cash cap</Badge>
        ) : (
          <Badge tone="muted">
            <span className="pulse-dot mr-1" /> Open
          </Badge>
        )}
      </PageHeader>

      {/* Big money summary */}
      <div className="mb-4 grid gap-px border border-border bg-border sm:grid-cols-3">
        <div className="bg-surface p-5">
          <div className="text-xs uppercase tracking-wide text-muted">Cash in this branch</div>
          <div className={`tnum mt-1 text-3xl font-medium ${branch.negative ? "text-accent" : "text-fg"}`}>
            {usd(branch.float)}
          </div>
          <div className="text-xs text-muted">You can pay out up to {usd(Math.max(0, canPayOut))}</div>
        </div>
        <div className="bg-surface p-5">
          <div className="text-xs uppercase tracking-wide text-muted">Taken in</div>
          <div className="tnum mt-1 text-3xl font-medium text-fg">{usd(branch.cashIn)}</div>
          <div className="text-xs text-muted">deposits received here</div>
        </div>
        <div className="bg-surface p-5">
          <div className="text-xs uppercase tracking-wide text-muted">Paid out</div>
          <div className="tnum mt-1 text-3xl font-medium text-accent">{usd(branch.cashOut)}</div>
          <div className="text-xs text-muted">collections paid here</div>
        </div>
      </div>

      {/* Three big actions */}
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <button
          onClick={() => setAction("deposit")}
          className="group flex flex-col items-start gap-1 border border-border bg-surface p-5 text-left shadow-sm transition hover:border-accent"
        >
          <span className="grid h-10 w-10 place-items-center border border-border bg-surface-2 text-fg">＋</span>
          <span className="mt-1 text-base font-semibold">Take a deposit</span>
          <span className="text-xs text-muted">Someone brings in cash</span>
        </button>
        <button
          onClick={() => setAction("collect")}
          className="group flex flex-col items-start gap-1 border border-border bg-surface p-5 text-left shadow-sm transition hover:border-accent"
        >
          <span className="grid h-10 w-10 place-items-center border border-border bg-surface-2 text-accent">−</span>
          <span className="mt-1 text-base font-semibold">Pay out cash</span>
          <span className="text-xs text-muted">Someone collects money</span>
        </button>
        <button
          onClick={() => setAction("transfer")}
          className="group flex flex-col items-start gap-1 border border-border bg-surface p-5 text-left shadow-sm transition hover:border-accent"
        >
          <span className="grid h-10 w-10 place-items-center border border-border bg-surface-2 text-muted">⇄</span>
          <span className="mt-1 text-base font-semibold">Send cash to a branch</span>
          <span className="text-xs text-muted">Move money between branches</span>
        </button>
      </div>

      {/* Receipt ready */}
      {receipt && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border border-border bg-surface-2 p-4">
          <div className="text-sm">
            Deposit recorded for <span className="font-semibold">{receipt.name}</span> ·{" "}
            {usd(receipt.credited)} credited.
          </div>
          <div className="flex items-center gap-2">
            <Link href={`/invoice/${receipt.id}`} target="_blank">
              <Button variant="primary">Print receipt</Button>
            </Link>
            <Button variant="ghost" onClick={() => setReceipt(null)}>
              Dismiss
            </Button>
          </div>
        </div>
      )}

      <div className="mb-4 grid gap-4 lg:grid-cols-2">
        {/* Authorize queue */}
        <Card
          title="Confirm payouts"
          action={<Badge tone={pending.length ? "outline" : "muted"}>{pending.length} to confirm</Badge>}
        >
          {pending.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">
              Nothing waiting. Payouts you record appear here to confirm the collector&apos;s ID.
            </p>
          ) : (
            <ul className="space-y-2">
              {pending.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 border border-border p-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium text-fg">
                        {r.collectorName ?? "Collector"}
                      </span>
                      <StatusBadge status={r.status} />
                    </div>
                    <div className="text-xs text-muted">
                      from {r.customerName ?? "account"} · {r.dateLabel} {r.time}
                    </div>
                    {r.flagReason && <div className="text-xs text-accent">⚠ {r.flagReason}</div>}
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="tnum text-sm font-semibold text-accent">
                      {signedUsd(r.amount, "cash-out")}
                    </span>
                    <Button variant="secondary" onClick={() => openVerify(r)}>
                      Confirm
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* Ask OMNI */}
        <AiChat
          suggestions={[
            "How much does Tendai Moyo have?",
            "Who collected from Tendai and when?",
            `How much cash does ${branch.name} hold?`,
          ]}
        />
      </div>

      {/* Account security */}
      <Card title="Your security" className="mb-4">
        <p className="mb-3 text-xs text-muted">
          Protect payouts with a device passkey and an AI-checked national ID.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex items-center justify-between border border-border p-3">
            <div>
              <div className="text-sm font-medium">Biometric passkey</div>
              <div className="text-xs text-muted">
                {user.hasPasskey ? `${user.passkeyCount} on this account` : "Windows Hello / fingerprint"}
              </div>
            </div>
            {user.hasPasskey ? (
              <Badge tone="muted">Active</Badge>
            ) : (
              <Button variant="secondary" loading={registering} onClick={doRegisterPasskey}>
                Register
              </Button>
            )}
          </div>
          <div className="flex items-center justify-between border border-border p-3">
            <div>
              <div className="text-sm font-medium">National ID (AI check)</div>
              <div className="text-xs text-muted">
                {user.idVerified ? "Verified against your record" : "Scan to verify identity"}
              </div>
            </div>
            {user.idVerified ? (
              <Badge tone="muted">Verified</Badge>
            ) : (
              <Button variant="secondary" loading={onboardScanning} onClick={() => onboardFileRef.current?.click()}>
                Scan ID
              </Button>
            )}
            <input ref={onboardFileRef} type="file" accept="image/*" capture="environment" hidden onChange={onOnboardId} />
          </div>
        </div>
      </Card>

      <LedgerTable
        rows={mine}
        title={`${branch.name} ledger`}
        subtitle="Every deposit, payout and transfer at your branch."
      />
      <div className="mt-3">
        <Link href={`/print/branch/${branch.id}`} target="_blank">
          <Button variant="secondary">Print / Save ledger as PDF</Button>
        </Link>
      </div>

      {/* ===== Action modal ===== */}
      <Modal
        open={action !== null}
        onClose={() => setAction(null)}
        title={
          action === "deposit"
            ? "Take a deposit"
            : action === "collect"
              ? "Pay out cash"
              : "Send cash to a branch"
        }
      >
        {action === "deposit" && (
          <div className="space-y-3">
            <Field label="Whose money is this?">
              <Input
                list="customer-names"
                placeholder="Customer name"
                value={depName}
                onChange={(e) => setDepName(e.target.value)}
                autoFocus
              />
            </Field>
            <Field label="How much are they bringing in?">
              <Input
                type="number"
                min={0}
                placeholder="0"
                value={depAmt}
                onChange={(e) => setDepAmt(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && submitDeposit()}
              />
            </Field>
            <p className="text-xs text-muted">A receipt is created you can print for the customer.</p>
            <Button loading={busy} disabled={!depName.trim() || !(Number(depAmt) > 0)} onClick={submitDeposit} className="w-full">
              Take {Number(depAmt) > 0 ? usd(Number(depAmt)) : "deposit"}
            </Button>
          </div>
        )}

        {action === "collect" && (
          <div className="space-y-3">
            <Field label="Whose account is the money coming from?">
              <Input
                list="customer-names"
                placeholder="Customer name"
                value={colName}
                onChange={(e) => setColName(e.target.value)}
                autoFocus
              />
            </Field>
            {colName.trim() && (
              <div className="text-xs text-muted">
                {colAvailable === null
                  ? "No account found yet for this name."
                  : `Available to collect: ${usd(colAvailable)}`}
              </div>
            )}
            <Field label="Who is collecting the cash?" hint="The person in front of you (may be someone they sent)">
              <Input
                placeholder="Collector name"
                value={colCollector}
                onChange={(e) => setColCollector(e.target.value)}
              />
            </Field>
            <Field label="How much are they collecting?">
              <Input
                type="number"
                min={0}
                placeholder="0"
                value={colAmt}
                onChange={(e) => setColAmt(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && submitCollect()}
              />
            </Field>
            <Button loading={busy} disabled={!colName.trim() || !(Number(colAmt) > 0)} onClick={submitCollect} className="w-full">
              Record payout
            </Button>
          </div>
        )}

        {action === "transfer" && (
          <div className="space-y-3">
            <div className="border border-border bg-surface-2 p-3 text-xs text-muted">
              This branch holds <span className="font-semibold text-fg">{usd(branch.float)}</span>.
            </div>
            <Field label="Send to which branch?">
              <Select value={trfTo} onChange={(e) => setTrfTo(e.target.value)}>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="How much cash are you sending?">
              <Input
                type="number"
                min={0}
                placeholder="0"
                value={trfAmt}
                onChange={(e) => setTrfAmt(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && submitTransfer()}
              />
            </Field>
            <Button loading={busy} disabled={!trfTo || !(Number(trfAmt) > 0)} onClick={submitTransfer} className="w-full">
              Send cash
            </Button>
          </div>
        )}
      </Modal>

      {/* customer name autocomplete */}
      <datalist id="customer-names">
        {customers.map((c) => (
          <option key={c.id} value={c.name} />
        ))}
      </datalist>

      {/* ===== Authorize collection modal ===== */}
      <Modal open={target !== null} onClose={() => setTarget(null)} title="Confirm the collector">
        {target && (
          <div className="mb-4 flex items-center justify-between border border-border bg-surface-2 p-3">
            <div>
              <div className="text-sm font-medium">{target.collectorName ?? "Collector"}</div>
              <div className="text-xs text-muted">
                from {target.customerName ?? "account"} · {target.id}
              </div>
            </div>
            <div className="tnum text-lg font-semibold text-accent">{signedUsd(target.amount, "cash-out")}</div>
          </div>
        )}

        <p className="mb-3 text-xs text-muted">
          Check you have seen the collector&apos;s ID, then confirm one way.
        </p>

        <div className="mb-4 grid grid-cols-3 gap-px border border-border bg-border">
          {(
            [
              ["password", "Password"],
              ["passkey", "Biometric"],
              ["document", "ID scan"],
            ] as [VMethod, string][]
          ).map(([m, label]) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setVmethod(m);
                setScanResult(null);
              }}
              className={`px-2 py-2 text-xs font-semibold transition-colors ${
                vmethod === m ? "bg-surface text-fg" : "bg-surface-2 text-muted hover:text-fg"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {vmethod === "password" && (
          <div className="space-y-3">
            <Field label="Your account password">
              <Input
                type="password"
                placeholder="Your OMNI password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && doPasswordVerify()}
              />
            </Field>
            <Button loading={busy} disabled={password.trim().length < 4} onClick={doPasswordVerify} className="w-full">
              Confirm &amp; release cash
            </Button>
          </div>
        )}

        {vmethod === "passkey" && (
          <div className="space-y-3">
            <p className="text-xs text-muted">Uses your device biometric (Windows Hello, Touch ID, fingerprint).</p>
            {user.hasPasskey ? (
              <Button loading={busy} onClick={doBiometricVerify} className="w-full">
                Confirm with biometric
              </Button>
            ) : (
              <div className="space-y-2">
                <div className="border border-border bg-surface-2 px-3 py-2 text-xs text-muted">
                  No passkey yet. Register one to use biometric.
                </div>
                <Button variant="secondary" loading={registering} onClick={doRegisterPasskey} className="w-full">
                  Register a passkey now
                </Button>
              </div>
            )}
          </div>
        )}

        {vmethod === "document" && (
          <div className="space-y-3">
            <p className="text-xs text-muted">Capture or upload the ID. OpenRouter vision reads and checks it.</p>
            <Button variant="secondary" loading={busy} onClick={() => modalFileRef.current?.click()} className="w-full">
              Capture / upload ID
            </Button>
            <input ref={modalFileRef} type="file" accept="image/*" capture="environment" hidden onChange={onModalId} />
            {scanResult && (
              <div className={`border px-3 py-2 text-xs ${scanResult.ok ? "border-border bg-surface-2" : "border-accent tint-accent"}`}>
                <div className="font-medium">{scanResult.message}</div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </>
  );
}
