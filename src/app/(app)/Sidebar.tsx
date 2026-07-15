"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, useReducedMotion, AnimatePresence } from "motion/react";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/theme";
import LogoutButton from "@/components/LogoutButton";

export type IconKey =
  | "console"
  | "overview"
  | "reports"
  | "verify"
  | "account"
  | "list"
  | "customers"
  | "flag"
  | "branches"
  | "settings"
  | "import";
export type NavItem = { href: string; label: string; icon: IconKey };

const RAIL_KEY = "omni_sidebar";

// Apply saved collapsed state before first paint (no flash, no mismatch).
export const sidebarInitScript = `
(function(){try{
  var v = localStorage.getItem('${RAIL_KEY}');
  document.documentElement.setAttribute('data-sidebar', v === 'collapsed' ? 'collapsed' : 'expanded');
}catch(e){}})();
`;

const ICONS: Record<IconKey, React.ReactNode> = {
  console: <path d="M4 6h16M4 12h16M4 18h10" />,
  overview: <path d="M3 13h8V3H3v10Zm0 8h8v-6H3v6Zm10 0h8V11h-8v10Zm0-18v6h8V3h-8Z" />,
  reports: (
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6ZM8 13h2v5H8v-5Zm4-3h2v8h-2v-8Zm4 5h2v3h-2v-3Z" />
  ),
  verify: <path d="M9 12l2 2 4-4M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />,
  account: (
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" />
  ),
  list: <path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01" />,
  customers: (
    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
  ),
  flag: <path d="M4 22V4c0-.6.4-1 1-1h13l-2.5 4L18 11H5" />,
  branches: <path d="M3 21h18M5 21V8l7-5 7 5v13M9.5 21v-6h5v6" />,
  settings: (
    <path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1.5 14h5M9.5 8h5M17.5 16h5" />
  ),
  import: <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />,
};

function NavLink({ item, onNavigate }: { item: NavItem; onNavigate?: () => void }) {
  const pathname = usePathname();
  const reduce = useReducedMotion();
  const active = pathname === item.href || pathname.startsWith(item.href + "/");
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      title={item.label}
      aria-current={active ? "page" : undefined}
      className={`rail-item group relative flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium transition-colors duration-150 ${
        active ? "bg-surface text-fg" : "text-muted hover:bg-surface/60 hover:text-fg"
      }`}
    >
      {active && (
        <motion.span
          layoutId="sidebar-active"
          className="absolute left-0 top-0 h-full w-0.5 bg-accent"
          transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 500, damping: 36 }}
        />
      )}
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={`shrink-0 ${active ? "text-accent" : "text-muted group-hover:text-fg"}`}
      >
        {ICONS[item.icon]}
      </svg>
      <span className="rail-label">{item.label}</span>
    </Link>
  );
}

function CollapseToggle() {
  function toggle() {
    const el = document.documentElement;
    const next = el.getAttribute("data-sidebar") === "collapsed" ? "expanded" : "collapsed";
    el.setAttribute("data-sidebar", next);
    try {
      localStorage.setItem(RAIL_KEY, next);
    } catch {}
  }
  return (
    <button
      onClick={toggle}
      title="Collapse sidebar"
      aria-label="Collapse sidebar"
      className="rail-item group flex w-full items-center gap-3 px-3.5 py-2.5 text-sm font-medium text-muted transition-colors hover:bg-surface/60 hover:text-fg"
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="rail-collapse-icon shrink-0">
        <path d="M15 18l-6-6 6-6" />
      </svg>
      <span className="rail-label">Collapse</span>
    </button>
  );
}

function Panel({
  items,
  userName,
  roleLabel,
  businessName,
  onNavigate,
  collapsible,
}: {
  items: NavItem[];
  userName: string;
  roleLabel: string;
  businessName: string;
  onNavigate?: () => void;
  collapsible?: boolean;
}) {
  return (
    <div className="flex h-full flex-col bg-surface-2">
      <div className="rail-brand flex items-center gap-2.5 border-b border-border px-5 py-4">
        <Logo className="h-7 w-7 shrink-0 text-fg" />
        <div className="rail-label min-w-0">
          <div className="truncate text-sm font-bold leading-tight tracking-[0.12em] text-fg uppercase">
            {businessName}
          </div>
          <div className="flex items-center gap-1.5 text-xs text-muted">
            <span className="pulse-dot" /> System active
          </div>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto py-3">
        {items.map((item) => (
          <NavLink key={item.href} item={item} onNavigate={onNavigate} />
        ))}
        {collapsible && <CollapseToggle />}
      </nav>

      <div className="border-t border-border p-3">
        <div className="rail-label min-w-0 px-1.5 pb-2">
          <div className="truncate text-sm font-medium text-fg">{userName}</div>
          <span className="mt-1 inline-flex rounded-none bg-surface px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted ring-1 ring-border">
            {roleLabel}
          </span>
        </div>
        <div className="rail-actions flex items-center gap-1.5">
          <ThemeToggle />
          <LogoutButton />
        </div>
      </div>
    </div>
  );
}

export default function Sidebar(props: {
  items: NavItem[];
  userName: string;
  roleLabel: string;
  businessName: string;
}) {
  const [open, setOpen] = useState(false);
  const reduce = useReducedMotion();

  return (
    <>
      <aside className="app-rail fixed inset-y-0 left-0 z-30 hidden border-r border-border lg:block">
        <Panel {...props} collapsible />
      </aside>

      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-surface-2/90 px-4 py-3 backdrop-blur-sm lg:hidden">
        <div className="flex items-center gap-2">
          <Logo className="h-7 w-7 text-fg" />
          <span className="text-sm font-bold uppercase tracking-[0.12em] text-fg">
            {props.businessName}
          </span>
        </div>
        <button
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          className="grid h-9 w-9 place-items-center border border-border text-muted hover:bg-surface hover:text-fg"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <path d="M3 6h18M3 12h18M3 18h18" />
          </svg>
        </button>
      </div>

      <AnimatePresence>
        {open && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              className="absolute inset-0 bg-black/40"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
            />
            <motion.div
              className="absolute inset-y-0 left-0 w-72 border-r border-border shadow-lg"
              initial={reduce ? { x: 0 } : { x: "-100%" }}
              animate={{ x: 0 }}
              exit={reduce ? { opacity: 0 } : { x: "-100%" }}
              transition={{ type: "tween", ease: [0.16, 1, 0.3, 1], duration: 0.32 }}
            >
              <Panel {...props} onNavigate={() => setOpen(false)} />
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
