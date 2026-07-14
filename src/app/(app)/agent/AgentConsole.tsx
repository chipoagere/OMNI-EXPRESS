"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  PageHeader,
  StatusBadge,
  Textarea,
} from "@/components/ui";
import Modal from "@/components/Modal";
import LedgerTable from "@/components/LedgerTable";
import { ProcessedTransaction } from "@/lib/types";
import type { IdScanResult } from "@/lib/ai";
import { signedUsd, usd } from "@/lib/format";
import { authenticatePasskey, registerPasskey } from "@/lib/webauthn-client";
import { fileToScaledDataUrl } from "@/lib/image-client";

const EXAMPLES = [
  "i want to send 8000 dollars",
  "cash out 2700 for Longchen",
  "Arlene received 1,500",
];

interface AgentUser {
  name: string;
  email: string;
  whatsapp: string;
  nationalId: string;
  hasPasskey: boolean;
  passkeyCount: number;
  idVerified: boolean;
}

type VMethod = "password" | "passkey" | "document";

export default function AgentConsole({
  user,
  mine,
}: {
  user: AgentUser;
  mine: ProcessedTransaction[];
}) {
  const router = useRouter();

  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);

  // account security (onboarding)
  const [registering, setRegistering] = useState(false);
  const [onboardScanning, setOnboardScanning] = useState(false);
  const onboardFileRef = useRef<HTMLInputElement>(null);

  // verification modal
  const [target, setTarget] = useState<ProcessedTransaction | null>(null);
  const [vmethod, setVmethod] = useState<VMethod>("password");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [scanResult, setScanResult] = useState<IdScanResult | null>(null);
  const modalFileRef = useRef<HTMLInputElement>(null);

  const pending = useMemo(
    () => mine.filter((r) => r.kind === "txn" && !r.verified),
    [mine]
  );
  const verifiedCount = mine.filter((r) => r.verified && r.kind === "txn").length;

  async function send() {
    if (!draft.trim()) return;
    setSending(true);
    try {
      const res = await fetch("/api/webhook/whatsapp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: draft }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not ingest message");
      const t = data.tx;
      const by = data.interpretation?.source === "openrouter" ? "AI understood" : "Parsed";
      toast.success(
        `${by} → ${t.type === "cash-in" ? "CASH-IN" : "CASH-OUT"} ${usd(t.amount)} · ${t.runner}`
      );
      setDraft("");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Ingest failed");
    } finally {
      setSending(false);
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
      } else {
        toast.error(data.message);
      }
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
      const res = await fetch("/api/tx/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: target.id, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Verification failed");
      toast.success(`Verified ${usd(target.amount)} with password`);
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
      toast.success(`Verified ${usd(target.amount)} with biometric passkey`);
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
        toast.success(`Verified ${usd(target.amount)} with ID scan`);
        router.refresh();
      } else {
        toast.error(data.message);
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "ID scan failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Agent Console"
        subtitle={`Signed in as ${user.name}. Confirm the money you handled.`}
      >
        <Badge tone="success">
          <span className="pulse-dot mr-1" /> WhatsApp linked
        </Badge>
      </PageHeader>

      {/* Connection / account facts */}
      <div className="mb-4 grid gap-px border border-border bg-border sm:grid-cols-4">
        {[
          ["WhatsApp number", user.whatsapp],
          ["National ID", user.nationalId],
          ["Email", user.email],
          ["Awaiting verification", `${pending.length}`],
        ].map(([label, value]) => (
          <div key={label} className="bg-surface p-4">
            <div className="text-[11px] uppercase tracking-wide text-muted">{label}</div>
            <div className="tnum mt-1 truncate text-sm font-semibold text-fg">{value}</div>
          </div>
        ))}
      </div>

      {/* Account security */}
      <Card title="Account Security" className="mb-4">
        <p className="mb-3 text-xs text-muted">
          Secure collections with a real device passkey and an AI-scanned national ID.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex items-center justify-between border border-border p-3">
            <div>
              <div className="text-sm font-medium">Biometric passkey</div>
              <div className="text-xs text-muted">
                {user.hasPasskey
                  ? `${user.passkeyCount} registered on this account`
                  : "Windows Hello / Touch ID / fingerprint"}
              </div>
            </div>
            {user.hasPasskey ? (
              <Badge tone="success">Active</Badge>
            ) : (
              <Button variant="secondary" loading={registering} onClick={doRegisterPasskey}>
                Register
              </Button>
            )}
          </div>

          <div className="flex items-center justify-between border border-border p-3">
            <div>
              <div className="text-sm font-medium">National ID (AI scan)</div>
              <div className="text-xs text-muted">
                {user.idVerified ? "Verified against your record" : "Scan to verify identity"}
              </div>
            </div>
            {user.idVerified ? (
              <Badge tone="success">Verified</Badge>
            ) : (
              <Button
                variant="secondary"
                loading={onboardScanning}
                onClick={() => onboardFileRef.current?.click()}
              >
                Scan ID
              </Button>
            )}
            <input
              ref={onboardFileRef}
              type="file"
              accept="image/*"
              capture="environment"
              hidden
              onChange={onOnboardId}
            />
          </div>
        </div>
      </Card>

      <div className="mb-6 grid gap-4 lg:grid-cols-2">
        {/* WhatsApp gateway simulator */}
        <Card title="WhatsApp Gateway Simulator">
          <p className="mb-3 text-xs text-muted">
            Type a message the way a member would in the treasury group — plain words, no
            commands. OpenRouter reads the intent, turns it into a pending cash-in / cash-out,
            and it lands below to verify. Real Meta Cloud API messages arrive the same way once
            WHATSAPP_* is configured.
          </p>
          <Textarea
            rows={3}
            placeholder="i want to send 8000 dollars"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                e.preventDefault();
                send();
              }
            }}
          />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {EXAMPLES.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => setDraft(ex)}
                className="rounded-none border border-border bg-surface-2 px-2 py-1 font-mono text-xs text-muted transition-colors hover:text-fg"
              >
                {ex}
              </button>
            ))}
          </div>
          <Button loading={sending} onClick={send} className="mt-3 w-full">
            Send webhook
          </Button>
        </Card>

        {/* Verification queue */}
        <Card
          title="Verification Queue"
          action={
            <Badge tone={pending.length ? "warning" : "success"}>{pending.length} awaiting</Badge>
          }
        >
          {pending.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">
              Nothing to verify. {verifiedCount} collections confirmed.
            </p>
          ) : (
            <ul className="space-y-2">
              {pending.map((r) => (
                <li
                  key={r.id}
                  className="flex items-center justify-between gap-3 border border-border p-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium text-fg">{r.runner}</span>
                      <StatusBadge status={r.status} />
                    </div>
                    <div className="tnum font-mono text-xs text-muted">
                      {r.id} · {r.dateLabel} {r.time}
                    </div>
                    {r.flagReason && <div className="text-xs text-danger">⚠ {r.flagReason}</div>}
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span
                      className={`tnum text-sm font-semibold ${
                        r.type === "cash-in" ? "text-success" : "text-danger"
                      }`}
                    >
                      {signedUsd(r.amount, r.type)}
                    </span>
                    <Button variant="secondary" onClick={() => openVerify(r)}>
                      Verify
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <LedgerTable
        rows={mine}
        title="My Transactions"
        subtitle="Everything attributed to your account, verified and pending."
      />

      {/* Verification modal — three real methods */}
      <Modal
        open={target !== null}
        onClose={() => setTarget(null)}
        title="Authorize collection"
      >
        {target && (
          <div className="mb-4 flex items-center justify-between border border-border bg-surface-2 p-3">
            <div>
              <div className="text-sm font-medium">{target.runner}</div>
              <div className="tnum font-mono text-xs text-muted">
                {target.id} · {target.dateLabel} {target.time}
              </div>
            </div>
            <div
              className={`tnum text-lg font-semibold ${
                target.type === "cash-in" ? "text-success" : "text-danger"
              }`}
            >
              {signedUsd(target.amount, target.type)}
            </div>
          </div>
        )}

        <p className="mb-3 text-xs text-muted">
          Prove the rightful individual is collecting. Choose one method.
        </p>

        {/* Method tabs */}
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
            <Field label="Account password">
              <Input
                type="password"
                placeholder="Your OMNI password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && doPasswordVerify()}
              />
            </Field>
            <Button
              loading={busy}
              disabled={password.trim().length < 4}
              onClick={doPasswordVerify}
              className="w-full"
            >
              Verify &amp; collect
            </Button>
          </div>
        )}

        {vmethod === "passkey" && (
          <div className="space-y-3">
            <p className="text-xs text-muted">
              Triggers your device biometric (Windows Hello, Touch ID, or fingerprint).
            </p>
            {user.hasPasskey ? (
              <Button loading={busy} onClick={doBiometricVerify} className="w-full">
                Verify with biometric passkey
              </Button>
            ) : (
              <div className="space-y-2">
                <div className="border border-border tint-warning px-3 py-2 text-xs">
                  No passkey registered yet. Register one to use biometric verification.
                </div>
                <Button
                  variant="secondary"
                  loading={registering}
                  onClick={doRegisterPasskey}
                  className="w-full"
                >
                  Register a passkey now
                </Button>
              </div>
            )}
          </div>
        )}

        {vmethod === "document" && (
          <div className="space-y-3">
            <p className="text-xs text-muted">
              Capture or upload your national ID. OpenRouter vision reads it and matches the
              name / ID number on your account.
            </p>
            <Button
              variant="secondary"
              loading={busy}
              onClick={() => modalFileRef.current?.click()}
              className="w-full"
            >
              Capture / upload national ID
            </Button>
            <input
              ref={modalFileRef}
              type="file"
              accept="image/*"
              capture="environment"
              hidden
              onChange={onModalId}
            />
            {scanResult && (
              <div
                className={`border px-3 py-2 text-xs ${
                  scanResult.ok ? "border-success/40 tint-success" : "border-danger/40 tint-danger"
                }`}
              >
                <div className="font-medium">{scanResult.message}</div>
                {scanResult.extracted.fullName && (
                  <div className="mt-1 text-muted">
                    Read: {scanResult.extracted.fullName}
                    {scanResult.extracted.idNumber ? ` · ${scanResult.extracted.idNumber}` : ""}
                    {" · "}
                    {scanResult.source === "openrouter"
                      ? `AI confidence ${(scanResult.confidence * 100).toFixed(0)}%`
                      : "fallback"}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </Modal>
    </>
  );
}
