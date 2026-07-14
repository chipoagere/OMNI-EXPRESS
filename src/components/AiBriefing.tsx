"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Badge, Button, Card } from "./ui";

export default function AiBriefing({
  kind,
  title,
  initial,
}: {
  kind: "manager" | "executive";
  title: string;
  initial: string;
}) {
  const [text, setText] = useState(initial);
  const [source, setSource] = useState<"deterministic" | "openrouter">("deterministic");
  const [model, setModel] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function regenerate() {
    setLoading(true);
    try {
      const res = await fetch("/api/ai/briefing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "AI request failed");
      setText(data.text);
      setSource(data.source);
      setModel(data.model);
      toast.success(
        data.source === "openrouter"
          ? `Generated via ${data.model}`
          : "No OpenRouter key set — showing the deterministic summary"
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "AI request failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card
      title={title}
      action={
        <Badge tone={source === "openrouter" ? "success" : "muted"}>
          {source === "openrouter" ? `OpenRouter · ${model}` : "Deterministic"}
        </Badge>
      }
    >
      <p className="whitespace-pre-wrap text-sm leading-relaxed text-fg">{text}</p>
      <div className="mt-4 flex items-center gap-3">
        <Button variant="secondary" loading={loading} onClick={regenerate}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 12a9 9 0 1 1-3-6.7L21 8" />
            <path d="M21 3v5h-5" />
          </svg>
          {loading ? "Generating…" : "Regenerate with AI"}
        </Button>
        <span className="text-xs text-muted">
          Powered by OpenRouter. Falls back to deterministic rules with no key.
        </span>
      </div>
    </Card>
  );
}
