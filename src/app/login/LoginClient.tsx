"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { Button, Field, Input } from "@/components/ui";

const DEMO_ACCOUNTS = [
  { role: "Branch Clerk", tag: "runs a branch", email: "agent@omni.express" },
  { role: "Manager", tag: "runs operations", email: "manager@omni.express" },
  { role: "Owner", tag: "reads reports", email: "exec@omni.express" },
];
const DEMO_PASSWORD = "omni1234";

export default function LoginClient({
  showDemo,
  businessName,
}: {
  showDemo: boolean;
  businessName: string;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    if (res.ok) {
      const data = (await res.json()) as { home: string };
      router.push(data.home);
      router.refresh();
    } else {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Login failed");
      setLoading(false);
    }
  }

  function fill(accountEmail: string) {
    setEmail(accountEmail);
    setPassword(DEMO_PASSWORD);
    setError(null);
  }

  return (
    <main className="grid min-h-screen bg-bg text-fg lg:grid-cols-[1.1fr_1fr]">
      {/* Brand panel */}
      <section className="relative hidden flex-col justify-between border-r border-border bg-surface-2 p-12 lg:flex">
        <div className="flex items-center gap-3">
          <Logo className="h-8 w-8 text-fg" />
          <span className="text-lg font-bold uppercase tracking-[0.18em]">{businessName}</span>
        </div>

        <div className="max-w-md">
          <div className="mb-4 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted">
            <span className="pulse-dot" /> System active
          </div>
          <h1 className="text-4xl font-semibold leading-[1.05] tracking-tight text-fg">
            Every dollar that moves is verified to a person.
          </h1>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted">
            WhatsApp messages become recorded transactions. Clerks confirm each
            collection, managers watch the cash in real time, and anything unusual is
            flagged the moment it happens.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-px border border-border bg-border text-center">
          {[
            ["3", "role tiers"],
            ["1", "reconciled ledger"],
            ["0", "unverified releases"],
          ].map(([n, l]) => (
            <div key={l} className="bg-surface-2 p-4">
              <div className="tnum text-2xl font-semibold">{n}</div>
              <div className="mt-1 text-[11px] uppercase tracking-wide text-muted">{l}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Sign-in panel */}
      <section className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="mb-6 flex items-center gap-2.5 lg:hidden">
            <Logo className="h-8 w-8 text-fg" />
            <span className="text-lg font-bold uppercase tracking-[0.16em]">{businessName}</span>
          </div>

          <h2 className="text-2xl font-semibold tracking-tight">Sign in</h2>
          <p className="mt-1 text-sm text-muted">Each role has its own account.</p>

          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <Field label="Email">
              <Input
                type="email"
                required
                autoComplete="username"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Field>
            <Field label="Password">
              <Input
                type="password"
                required
                autoComplete="current-password"
                placeholder="Your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </Field>
            {error && <p className="text-sm text-danger">{error}</p>}
            <Button type="submit" loading={loading} className="w-full">
              {loading ? "Signing in…" : "Sign in"}
            </Button>
          </form>

          <p className="mt-4 text-sm text-muted">
            New staff member?{" "}
            <Link
              href="/register"
              className="font-semibold text-fg underline-offset-4 hover:underline"
            >
              Create your account
            </Link>
          </p>

          <p className="mt-6 text-xs text-muted">
            <Link href="/privacy" className="underline underline-offset-4 hover:text-fg">
              Privacy policy
            </Link>
            {" · "}
            <Link href="/terms" className="underline underline-offset-4 hover:text-fg">
              Terms of service
            </Link>
          </p>

          {showDemo && (
            <div className="mt-6 border border-border bg-surface-2 p-4">
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted">
                Demo accounts · password{" "}
                <span className="tnum font-mono text-fg">{DEMO_PASSWORD}</span>
              </div>
              <div className="space-y-1">
                {DEMO_ACCOUNTS.map((a) => (
                  <button
                    key={a.email}
                    type="button"
                    onClick={() => fill(a.email)}
                    className="flex w-full items-center justify-between rounded-none border border-transparent px-2 py-1.5 text-left text-sm transition-colors hover:border-border hover:bg-surface"
                  >
                    <span>
                      <span className="font-medium text-fg">{a.role}</span>{" "}
                      <span className="text-xs text-muted">({a.tag})</span>
                    </span>
                    <span className="font-mono text-xs text-muted">{a.email}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
