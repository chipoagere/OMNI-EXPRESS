"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

const KEY = "omni_cookie_ack";

// The app sets exactly one strictly-necessary cookie (the sign-in session),
// so this is an honest acknowledgment notice — there is nothing optional to
// accept or reject, and saying otherwise would be theatre.
export default function CookieNotice() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    try {
      if (!localStorage.getItem(KEY)) setShow(true);
    } catch {
      // storage unavailable — stay hidden rather than nag on every load
    }
  }, []);

  function acknowledge() {
    try {
      localStorage.setItem(KEY, new Date().toISOString());
    } catch {}
    setShow(false);
  }

  if (!show) return null;

  return (
    <div
      role="region"
      aria-label="Cookie notice"
      className="fixed inset-x-0 bottom-0 z-[60] border-t border-border bg-surface-2 px-4 py-3 shadow-lg print:hidden"
    >
      <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          This app uses <strong className="text-fg">one cookie</strong> — it keeps you
          signed in. No tracking, no ads, no third parties.{" "}
          <Link href="/privacy" className="font-medium text-fg underline underline-offset-4">
            Read the privacy policy
          </Link>
        </p>
        <button
          onClick={acknowledge}
          className="border border-border bg-accent px-4 py-1.5 text-sm font-semibold text-accent-fg hover:brightness-95"
        >
          OK, got it
        </button>
      </div>
    </div>
  );
}
