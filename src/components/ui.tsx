import { TxStatus, TxType } from "@/lib/types";

// ===== Page header: title + optional subtitle + right-aligned actions. =====
export function PageHeader({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {children ? <div className="flex items-center gap-2">{children}</div> : null}
    </div>
  );
}

// ===== Card: flat, sharp, single border. No nesting. =====
export function Card({
  title,
  children,
  action,
  className = "",
}: {
  title?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-none border border-border bg-surface p-6 shadow-sm ${className}`}
    >
      {(title || action) && (
        <div className="mb-5 flex items-center justify-between gap-3">
          {title && (
            <h2 className="text-sm font-semibold tracking-tight text-fg">{title}</h2>
          )}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

// ===== Stat: one number, one label. Numbers are tabular. =====
export function Stat({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: string | number;
  hint?: string;
  tone?: "fg" | "success" | "warning" | "danger" | "accent";
}) {
  const color =
    tone === "success"
      ? "text-success"
      : tone === "warning"
        ? "text-warning"
        : tone === "danger"
          ? "text-danger"
          : tone === "accent"
            ? "text-accent"
            : "text-fg";
  return (
    <div className="rounded-none border border-border bg-surface p-5 shadow-sm">
      <div className={`tnum text-3xl font-semibold tracking-tight ${color}`}>{value}</div>
      <div className="mt-1 text-sm font-medium text-muted">{label}</div>
      {hint && <div className="mt-1 text-xs text-muted/80">{hint}</div>}
    </div>
  );
}

// ===== Badges =====
export function Badge({
  children,
  tone = "muted",
  className = "",
}: {
  children: React.ReactNode;
  tone?: "muted" | "success" | "warning" | "danger" | "danger-solid" | "accent";
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-none px-2 py-0.5 text-xs font-semibold uppercase tracking-wide tint-${tone} ${className}`}
    >
      {children}
    </span>
  );
}

const STATUS_TONE: Record<TxStatus, "success" | "warning" | "danger-solid"> = {
  Verified: "success",
  Pending: "warning",
  Flagged: "danger-solid",
};

export function StatusBadge({ status }: { status: TxStatus }) {
  return <Badge tone={STATUS_TONE[status]}>{status}</Badge>;
}

export function TypeBadge({ type, kind }: { type: TxType; kind: "txn" | "handoff" }) {
  if (kind === "handoff") return <Badge tone="muted">Hand-off</Badge>;
  return (
    <Badge tone={type === "cash-in" ? "success" : "danger"}>
      {type === "cash-in" ? "Cash-in" : "Cash-out"}
    </Badge>
  );
}

// ===== Button: one shape, full state vocabulary, pressable. =====
type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  loading?: boolean;
};

const buttonVariants: Record<NonNullable<ButtonProps["variant"]>, string> = {
  primary: "bg-accent text-accent-fg hover:brightness-95",
  secondary: "border border-border bg-surface text-fg hover:bg-surface-2",
  ghost: "text-muted hover:bg-surface-2 hover:text-fg",
  danger: "bg-danger text-white hover:brightness-95",
};

export function Button({
  variant = "primary",
  loading,
  className = "",
  children,
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-none px-4 py-2 text-sm font-semibold transition disabled:pointer-events-none disabled:opacity-60 ${buttonVariants[variant]} ${className}`}
      {...props}
    >
      {loading && (
        <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
          <path className="opacity-90" d="M22 12a10 10 0 0 1-10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        </svg>
      )}
      {children}
    </button>
  );
}

// ===== Field + Input + controls: one focus treatment across the app. =====
export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <label htmlFor={htmlFor} className="block">
      <span className="mb-1 block text-xs font-medium text-muted">{label}</span>
      {children}
      {error ? (
        <span className="mt-1 block text-xs text-danger">{error}</span>
      ) : hint ? (
        <span className="mt-1 block text-xs text-muted/80">{hint}</span>
      ) : null}
    </label>
  );
}

export const inputClass =
  "w-full rounded-none border border-border bg-surface px-3 py-2 text-sm text-fg placeholder:text-muted/60 focus:border-accent";

export function Input({ className = "", ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`${inputClass} ${className}`} {...props} />;
}

export function Textarea({
  className = "",
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={`${inputClass} ${className}`} {...props} />;
}

export function Select({
  className = "",
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={`${inputClass} ${className}`} {...props}>
      {children}
    </select>
  );
}
