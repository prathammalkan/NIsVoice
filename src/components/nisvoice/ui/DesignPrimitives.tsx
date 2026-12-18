"use client";

import React from "react";
import type { LucideIcon } from "lucide-react";

const AVATAR_GRADIENTS = [
  "from-blue-500 to-indigo-600",
  "from-emerald-500 to-teal-600",
  "from-violet-500 to-purple-600",
  "from-amber-500 to-orange-600",
  "from-rose-500 to-pink-600",
  "from-cyan-500 to-sky-600",
];

function hashName(input: string): number {
  let acc = 0;
  for (let i = 0; i < input.length; i += 1) {
    acc = (acc * 31 + input.charCodeAt(i)) >>> 0;
  }
  return acc;
}

/**
 * Tactile iOS-grade spring switch with semantic ARIA role.
 */
export function AppleSwitch({
  checked,
  label,
  onToggle,
}: {
  checked: boolean;
  label: string;
  onToggle: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onToggle(!checked)}
      className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full p-1 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--nv-accent)] ${
        checked
          ? "bg-emerald-500 shadow-[inset_0_1px_1px_rgba(255,255,255,0.3)]"
          : "bg-[var(--nv-surface-subtle)] border border-[var(--nv-border-strong)]"
      }`}
    >
      <span
        className={`inline-block h-6 w-6 rounded-full bg-white shadow-md transition-transform duration-200 ${
          checked ? "translate-x-6" : "translate-x-0"
        }`}
      />
    </button>
  );
}

/**
 * Non-wrapping brand CTA with specular top bevel and >=44px touch target.
 */
export function PrimaryCtaButton({
  children,
  onClick,
  disabled,
  className = "",
  ariaLabel,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
  ariaLabel?: string;
}) {
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={onClick}
      className={`nv-primary-btn inline-flex min-h-[44px] shrink-0 whitespace-nowrap items-center justify-center gap-2 rounded-full px-5 py-2.5 text-[15px] font-bold transition-all active:scale-[0.97] disabled:opacity-35 disabled:shadow-none ${className}`}
    >
      {children}
    </button>
  );
}

/**
 * Non-wrapping compact badge / status pill anchored in screen chrome.
 */
export function StatusPill({
  dotColor = "bg-emerald-500",
  children,
}: {
  dotColor?: string;
  children: React.ReactNode;
}) {
  return (
    <span className="nv-card inline-flex min-h-[32px] shrink-0 whitespace-nowrap items-center gap-2 rounded-full px-3 py-1 text-[12px] font-medium text-[var(--nv-text-secondary)]">
      <span className={`h-2 w-2 shrink-0 rounded-full ${dotColor}`} />
      <span>{children}</span>
    </span>
  );
}

/**
 * Color-coded isolated category badge matching the 8pt design grid.
 */
export function CategoryIconPill({
  icon: Icon,
  toneClass,
  size = "md",
}: {
  icon: LucideIcon;
  toneClass: string;
  size?: "sm" | "md" | "lg";
}) {
  const dims =
    size === "lg"
      ? "h-12 w-12 rounded-2xl"
      : size === "sm"
        ? "h-8 w-8 rounded-xl"
        : "h-10 w-10 rounded-2xl";
  const iconDims =
    size === "lg" ? "h-6 w-6" : size === "sm" ? "h-4 w-4" : "h-5 w-5";

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center ${dims} ${toneClass}`}
    >
      <Icon className={iconDims} />
    </span>
  );
}

/**
 * Humanized gradient monogram avatar for People Splits & IOU settle cards.
 */
export function PersonAvatar({ name }: { name: string }) {
  const clean = name.trim() || "?";
  const parts = clean.split(/\s+/);
  const initials =
    parts.length >= 2
      ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
      : clean.slice(0, 2).toUpperCase();
  const gradient =
    AVATAR_GRADIENTS[hashName(clean.toLowerCase()) % AVATAR_GRADIENTS.length];

  return (
    <div
      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${gradient} text-[15px] font-bold text-white shadow-sm`}
      aria-hidden="true"
    >
      {initials}
    </div>
  );
}

/**
 * Consistent 8pt uppercase section header with optional right-aligned action.
 */
export function SectionHeader({
  title,
  count,
  rightSlot,
}: {
  title: string;
  count?: number;
  rightSlot?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3 px-1">
      <h2 className="text-[12px] font-bold uppercase tracking-[0.06em] text-[var(--nv-muted)]">
        {title}
        {typeof count === "number" ? ` (${count})` : ""}
      </h2>
      {rightSlot}
    </div>
  );
}

/**
 * Guided empty state with ambient halo artwork and direct action chips.
 */
export function EmptyStateCard({
  icon: Icon,
  iconTone = "bg-[var(--nv-accent-soft)] text-[var(--nv-accent)]",
  title,
  subtitle,
  actions,
}: {
  icon: LucideIcon;
  iconTone?: string;
  title: string;
  subtitle: string;
  actions?: Array<{ label: string; onClick: () => void }>;
}) {
  return (
    <div className="nv-card relative overflow-hidden rounded-3xl p-6 text-center">
      <div className="pointer-events-none absolute -top-12 left-1/2 h-28 w-44 -translate-x-1/2 rounded-full bg-[var(--nv-accent)]/10 blur-2xl" />
      <div className="relative space-y-4">
        <div className="mx-auto flex justify-center">
          <CategoryIconPill icon={Icon} toneClass={iconTone} size="lg" />
        </div>
        <div className="space-y-1.5">
          <p className="text-[20px] font-bold tracking-[-0.02em] text-[var(--nv-text)]">
            {title}
          </p>
          <p className="mx-auto max-w-[300px] text-[15px] leading-relaxed text-[var(--nv-muted)]">
            {subtitle}
          </p>
        </div>
        {actions && actions.length > 0 && (
          <div className="flex flex-wrap justify-center gap-2 pt-1">
            {actions.map((act) => (
              <button
                key={act.label}
                type="button"
                onClick={act.onClick}
                className="min-h-[44px] rounded-full border border-[var(--nv-border-strong)] bg-[var(--nv-surface-subtle)] px-4 py-2 text-[12px] font-bold text-[var(--nv-text)] transition active:scale-95"
              >
                {act.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
