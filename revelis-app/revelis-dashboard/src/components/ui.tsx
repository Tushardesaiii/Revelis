import clsx from "clsx";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { resolveMediaUrl } from "@/lib/media";

// ---------------------------------------------------------------------------
// Presentational kit — shared across every module. Mirrors the mobile apps'
// GlassCard / StatTile / Pill / GradientButton primitives.
// ---------------------------------------------------------------------------

export function Card({
  children,
  className,
  glow,
  holo,
}: {
  children: ReactNode;
  className?: string;
  glow?: boolean;
  /** Wrap the card in the iridescent holo shimmer edge (for "live" surfaces). */
  holo?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-[20px] p-5 backdrop-blur",
        holo ? "holo" : "border border-stroke bg-app-card/80",
        glow && !holo && "glow-pink",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function PageHeader({
  title,
  action,
}: {
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="mb-6 flex items-start justify-between gap-4">
      <h1 className="text-lg font-semibold text-text-primary">{title}</h1>
      {action}
    </div>
  );
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between">
      <h2 className="text-sm font-semibold uppercase tracking-wider text-text-muted">{children}</h2>
      {right}
    </div>
  );
}

/**
 * Card heading — mirrors the mobile app's `SectionHeader` (the "Quick Actions"
 * treatment): a large white semibold title with an optional grey subtitle and
 * a right-aligned action/badge. Use inside cards instead of the uppercase
 * muted `SectionTitle` when the header should read as a prominent title.
 */
export function CardTitle({
  children,
  subtitle,
  right,
}: {
  children: ReactNode;
  subtitle?: string;
  right?: ReactNode;
}) {
  return (
    <div className="mb-3 flex items-start justify-between gap-3">
      <div>
        <h2 className="text-lg font-semibold text-text-primary">{children}</h2>
        {subtitle && <p className="mt-0.5 text-xs text-text-secondary">{subtitle}</p>}
      </div>
      {right}
    </div>
  );
}

export function StatTile({
  label,
  value,
  delta,
  icon,
  accent = "pink",
}: {
  label: string;
  value: string;
  delta?: { value: string; up?: boolean };
  icon?: ReactNode;
  accent?: "pink" | "purple" | "blue" | "cyan" | "green" | "amber" | "red";
}) {
  const ring = {
    pink: "text-neon-pink",
    purple: "text-neon-purple",
    blue: "text-neon-blue",
    cyan: "text-neon-cyan",
    green: "text-success",
    amber: "text-warning",
    red: "text-danger",
  }[accent];
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-text-muted">{label}</span>
        {icon && <span className={ring}>{icon}</span>}
      </div>
      <div className="mt-2 text-2xl font-semibold text-text-primary">{value}</div>
      {delta && (
        <div
          className={clsx(
            "mt-1 text-xs font-medium",
            delta.up === false ? "text-danger" : "text-success",
          )}
        >
          {delta.up === false ? "▼" : "▲"} {delta.value}
        </div>
      )}
    </Card>
  );
}

type Tone = "pink" | "purple" | "blue" | "cyan" | "green" | "amber" | "red" | "neutral";

const toneClasses: Record<Tone, string> = {
  pink: "bg-neon-pink/15 text-neon-pink border-neon-pink/30",
  purple: "bg-neon-purple/15 text-neon-purple border-neon-purple/30",
  blue: "bg-neon-blue/15 text-neon-blue border-neon-blue/30",
  cyan: "bg-neon-cyan/15 text-neon-cyan border-neon-cyan/30",
  green: "bg-success/15 text-success border-success/30",
  amber: "bg-warning/15 text-warning border-warning/30",
  red: "bg-danger/15 text-danger border-danger/30",
  neutral: "bg-white/5 text-text-secondary border-stroke",
};

export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: Tone }) {
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        toneClasses[tone],
      )}
    >
      {children}
    </span>
  );
}

/**
 * Primary CTA — the signature revelis-app holo shimmer: a deep-black fill
 * wrapped by a travelling iridescent edge (pink → chrome → lavender → blue).
 * `grey` falls back to the restrained steel shimmer; `outline` is a static
 * subtle border (same family, no animation).
 */
export function ShimmerButton({
  children,
  onClick,
  className,
  type = "button",
  outline,
  grey,
  disabled,
}: {
  children: ReactNode;
  onClick?: () => void;
  className?: string;
  type?: "button" | "submit";
  outline?: boolean;
  /** Use the restrained grey shimmer instead of the iridescent holo edge. */
  grey?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={clsx(
        "inline-flex items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition active:scale-[0.98]",
        outline
          ? "border border-bright-stroke bg-app-elevated text-text-secondary hover:border-bright-stroke hover:text-text-primary"
          : grey
            ? "shimmer text-text-primary"
            : "holo text-text-primary",
        disabled && "cursor-not-allowed opacity-60",
        className,
      )}
    >
      {children}
    </button>
  );
}

/** @deprecated kept for import compatibility — use ShimmerButton. */
export const GradientButton = ShimmerButton;

export function Progress({ value, tone = "pink" }: { value: number; tone?: Tone }) {
  const fill: Record<string, string> = {
    pink: "bg-neon-pink",
    purple: "bg-neon-purple",
    blue: "bg-neon-blue",
    cyan: "bg-neon-cyan",
    green: "bg-success",
    amber: "bg-warning",
    red: "bg-danger",
    neutral: "bg-text-muted",
  };
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-app-elevated">
      <div
        className={clsx("h-full rounded-full transition-all", fill[tone])}
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}

// Generic table -------------------------------------------------------------
export interface Column<T> {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  className?: string;
}

export function DataTable<T extends { id: string }>({
  columns,
  rows,
  empty = "No records",
}: {
  columns: Column<T>[];
  rows: T[];
  empty?: string;
}) {
  return (
    <div className="overflow-x-auto rounded-[20px] border border-stroke bg-app-card/60">
      <table className="w-full min-w-[640px] border-collapse text-sm">
        <thead>
          <tr className="border-b border-stroke text-left">
            {columns.map((c) => (
              <th
                key={c.key}
                className={clsx(
                  "px-4 py-3 text-xs font-semibold uppercase tracking-wider text-text-muted",
                  c.className,
                )}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="px-4 py-10 text-center text-text-muted">
                {empty}
              </td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr
                key={row.id}
                className="border-b border-stroke/60 transition last:border-0 hover:bg-white/[0.02]"
              >
                {columns.map((c) => (
                  <td key={c.key} className={clsx("px-4 py-3 text-text-secondary", c.className)}>
                    {c.render(row)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

export function FeatureNote({ children }: { children: ReactNode }) {
  return (
    <div className="mt-6 rounded-2xl border border-stroke bg-app-elevated px-4 py-3 text-xs text-text-secondary">
      {children}
    </div>
  );
}

export function Avatar({ name, src }: { name: string; src?: string }) {
  const initials = name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={resolveMediaUrl(src)} alt={name} className="h-8 w-8 rounded-full object-cover" />;
  }
  return (
    <span className="grid h-8 w-8 place-items-center rounded-full bg-app-elevated text-xs font-semibold text-text-secondary">
      {initials}
    </span>
  );
}
