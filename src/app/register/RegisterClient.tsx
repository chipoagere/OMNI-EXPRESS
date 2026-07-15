"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { Button, Field, Input } from "@/components/ui";

export default function RegisterClient({
  firstRun,
  businessName,
}: {
  firstRun: boolean;
  businessName: string;
}) {
  const router = useRouter();
  const [form, setForm] = useState({
    name: "",
    whatsapp: "",
    nationalId: "",
    email: "",
    password: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [k]: e.target.value });

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      const data = (await res.json()) as { home: string };
      router.push(data.home);
      router.refresh();
    } else {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Could not create account");
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-bg p-6 text-fg">
      <div className="w-full max-w-md border border-border bg-surface p-8 shadow-sm">
        <div className="flex items-center gap-2.5">
          <Logo className="h-8 w-8 text-fg" />
          <span className="text-lg font-bold uppercase tracking-[0.16em]">{businessName}</span>
        </div>
        {firstRun ? (
          <>
            <h1 className="mt-5 text-2xl font-semibold tracking-tight">
              Create the owner account
            </h1>
            <p className="mt-1 text-sm text-muted">
              This is a fresh install. The first account becomes the Owner, who can add
              branches, register agent numbers and invite the rest of the team.
            </p>
          </>
        ) : (
          <>
            <h1 className="mt-5 text-2xl font-semibold tracking-tight">Create your account</h1>
            <p className="mt-1 text-sm text-muted">
              Connect your WhatsApp number so your texts become transactions on your
              account. Your national ID and email secure the money against theft and
              fraud.
            </p>
          </>
        )}

        <form onSubmit={onSubmit} className="mt-6 space-y-4">
          <Field label="Full name">
            <Input required value={form.name} onChange={set("name")} placeholder="e.g. Jethro" />
          </Field>
          <Field label="WhatsApp number" hint="The number you send transaction texts from.">
            <Input
              required
              value={form.whatsapp}
              onChange={set("whatsapp")}
              placeholder="+263 77 000 0000"
            />
          </Field>
          <Field label="National Identification Number">
            <Input
              required
              value={form.nationalId}
              onChange={set("nationalId")}
              placeholder="63-2145789K47"
            />
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Email">
              <Input
                type="email"
                required
                value={form.email}
                onChange={set("email")}
                placeholder="you@example.com"
              />
            </Field>
            <Field label="Password">
              <Input
                type="password"
                required
                value={form.password}
                onChange={set("password")}
                placeholder="min 6 characters"
              />
            </Field>
          </div>
          {error && <p className="text-sm text-danger">{error}</p>}
          <p className="text-xs text-muted">
            By creating an account you agree to the{" "}
            <Link href="/terms" className="underline underline-offset-4 hover:text-fg">
              Terms of Service
            </Link>{" "}
            and the{" "}
            <Link href="/privacy" className="underline underline-offset-4 hover:text-fg">
              Privacy Policy
            </Link>
            .
          </p>
          <Button type="submit" loading={loading} className="w-full">
            {loading
              ? "Creating account…"
              : firstRun
                ? "Create the owner account"
                : "Create account"}
          </Button>
        </form>

        {!firstRun && (
          <p className="mt-4 text-center text-sm text-muted">
            Already have an account?{" "}
            <Link href="/login" className="font-semibold text-fg underline-offset-4 hover:underline">
              Sign in
            </Link>
          </p>
        )}
      </div>
    </main>
  );
}
