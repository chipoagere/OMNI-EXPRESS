"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Badge, Button, Card, Input } from "./ui";

interface Turn {
  q: string;
  a: string;
  source: "openrouter" | "deterministic";
}

export default function AiChat({
  suggestions = [
    "How much does Tendai Moyo have?",
    "Who collected from Tendai and when?",
    "How much cash does Pomona hold?",
    "What is flagged right now?",
  ],
}: {
  suggestions?: string[];
}) {
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);

  async function ask(question: string) {
    const text = question.trim();
    if (!text || busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: text }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not answer that");
      setTurns((t) => [{ q: text, a: data.answer, source: data.source }, ...t]);
      setQ("");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not answer that");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card
      title="Ask OMNI"
      action={<Badge tone="accent">AI</Badge>}
    >
      <p className="mb-3 text-xs text-muted">
        Ask about anyone&apos;s money in plain words — balances, who collected what, branch cash.
      </p>
      <div className="flex gap-2">
        <Input
          placeholder="How much does John Doe have?"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && ask(q)}
        />
        <Button loading={busy} onClick={() => ask(q)}>
          Ask
        </Button>
      </div>

      <div className="mt-2 flex flex-wrap gap-1.5">
        {suggestions.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => ask(s)}
            className="rounded-none border border-border bg-surface-2 px-2 py-1 text-xs text-muted transition-colors hover:text-fg"
          >
            {s}
          </button>
        ))}
      </div>

      {turns.length > 0 && (
        <ul className="mt-4 space-y-3">
          {turns.map((t, i) => (
            <li key={i} className="border border-border p-3">
              <div className="text-xs font-medium text-muted">{t.q}</div>
              <div className="mt-1 text-sm text-fg">{t.a}</div>
              <div className="mt-1 text-[10px] uppercase tracking-wide text-muted/70">
                {t.source === "openrouter" ? "AI" : "from the ledger"}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
