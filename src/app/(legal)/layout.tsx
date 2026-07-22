import Link from "next/link";
import { Logo } from "@/components/Logo";
import { getSettings } from "@/lib/store";

// Public shell for the legal pages (privacy, terms). No auth — people must be
// able to read these before creating an account.

// The business name comes from live settings, so these render per request
// rather than being prerendered against a database that may not exist yet
// at build time.
export const dynamic = "force-dynamic";

export default async function LegalLayout({ children }: { children: React.ReactNode }) {
  const businessName = (await getSettings()).businessName || "OMNI EXPRESS";
  return (
    <div className="min-h-screen bg-bg text-fg">
      <header className="border-b border-border bg-surface-2">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-2.5">
            <Logo className="h-7 w-7 text-fg" />
            <span className="text-sm font-bold uppercase tracking-[0.12em]">{businessName}</span>
          </Link>
          <nav className="flex items-center gap-4 text-sm text-muted">
            <Link href="/privacy" className="hover:text-fg">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-fg">
              Terms
            </Link>
            <Link href="/login" className="font-medium text-fg underline-offset-4 hover:underline">
              Sign in
            </Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-6 py-10">{children}</main>
    </div>
  );
}
