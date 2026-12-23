"use client";

import React from "react";

/* ── Buttons ─────────────────────────────────────────────── */

const BUTTON_VARIANTS = {
  primary:
    "bg-indigo-600 text-white shadow-sm shadow-indigo-200 hover:bg-indigo-700 focus-visible:ring-indigo-500/25",
  dark: "bg-slate-900 text-white shadow-sm hover:bg-slate-800 focus-visible:ring-slate-400/30",
  secondary:
    "border border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-slate-50 focus-visible:ring-slate-300/50",
  success:
    "bg-emerald-600 text-white shadow-sm shadow-emerald-200 hover:bg-emerald-700 focus-visible:ring-emerald-500/25",
  danger:
    "bg-red-600 text-white shadow-sm shadow-red-200 hover:bg-red-700 focus-visible:ring-red-500/25",
  dangerSoft: "bg-red-50 text-red-600 hover:bg-red-100",
  warningSoft: "bg-amber-50 text-amber-700 hover:bg-amber-100",
  successSoft: "bg-emerald-50 text-emerald-700 hover:bg-emerald-100",
  infoSoft: "bg-indigo-50 text-indigo-600 hover:bg-indigo-100",
  ghost: "text-slate-500 hover:bg-slate-100 hover:text-slate-700",
} as const;

export type ButtonVariant = keyof typeof BUTTON_VARIANTS;

export function Button({
  variant = "primary",
  className = "",
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-[13px] font-semibold transition focus:outline-none focus-visible:ring-4 disabled:cursor-not-allowed disabled:opacity-50 ${BUTTON_VARIANTS[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

/* ── Badges ──────────────────────────────────────────────── */

export function Badge({
  label,
  dotClassName = "",
  className = "",
}: {
  label: string;
  dotClassName?: string;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2 py-1 text-[11.5px] font-semibold ${className}`}
    >
      {dotClassName && <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotClassName}`} />}
      {label}
    </span>
  );
}

/* ── Status filter tile ──────────────────────────────────── */

export function StatTile({
  label,
  count,
  dotClassName,
  active,
  onClick,
}: {
  label: string;
  count: number;
  dotClassName: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`group rounded-2xl border p-4 text-left transition focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-500/20 ${
        active
          ? "border-indigo-300 bg-indigo-50/60 shadow-sm"
          : "border-slate-200/80 bg-white hover:border-slate-300 hover:shadow-sm"
      }`}
    >
      <span className="flex items-center gap-2">
        <span className={`h-2 w-2 rounded-full ${dotClassName}`} />
        <span className="text-[12.5px] font-medium text-slate-500">{label}</span>
      </span>
      <span className="mt-2 block text-[24px] font-semibold leading-none tracking-tight text-slate-900">
        {count}
      </span>
    </button>
  );
}

/* ── Search field ────────────────────────────────────────── */

export function SearchField({
  value,
  onChange,
  placeholder,
  className = "",
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  className?: string;
}) {
  return (
    <div className={`relative ${className}`}>
      <svg
        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
      </svg>
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="input-field pl-10"
      />
    </div>
  );
}

/* ── Empty state ─────────────────────────────────────────── */

export function EmptyState({
  title,
  description,
  icon,
  action,
}: {
  title: string;
  description: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="app-card flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
        {icon ?? (
          <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
        )}
      </div>
      <h3 className="text-[15px] font-semibold text-slate-900">{title}</h3>
      <p className="mt-1 max-w-sm text-[13px] text-slate-500">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/* ── Loading ─────────────────────────────────────────────── */

export function LoadingBlock({ label }: { label: string }) {
  return (
    <div className="flex items-center justify-center py-20" role="status" aria-busy="true">
      <div className="flex items-center gap-3 text-slate-500">
        <svg className="h-5 w-5 animate-spin" viewBox="0 0 24 24" aria-hidden="true">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
        </svg>
        <span className="text-sm font-medium">{label}</span>
      </div>
    </div>
  );
}

/* ── Error banner ────────────────────────────────────────── */

export function ErrorBanner({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <svg className="mt-0.5 h-5 w-5 shrink-0 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <p className="text-[13px] font-medium text-red-700">{message}</p>
      </div>
      <Button variant="danger" onClick={onRetry} className="shrink-0">
        Try again
      </Button>
    </div>
  );
}

/* ── Modal / bottom sheet ────────────────────────────────── */

export function Modal({
  title,
  subtitle,
  onClose,
  children,
  footer,
  headerRight,
  maxWidth = "max-w-md",
  bodyClassName = "",
}: {
  title: string;
  subtitle?: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  headerRight?: React.ReactNode;
  maxWidth?: string;
  bodyClassName?: string;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`relative flex max-h-[92vh] w-full ${maxWidth} flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl`}
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="min-w-0">
            <h3 className="text-[15px] font-semibold text-slate-900">{title}</h3>
            {subtitle && <div className="mt-0.5 text-[12.5px] text-slate-500">{subtitle}</div>}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {headerRight}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
        <div className={`min-h-0 flex-1 overflow-y-auto px-5 py-4 ${bodyClassName}`}>{children}</div>
        {footer && <div className="shrink-0 border-t border-slate-100 px-5 py-4">{footer}</div>}
      </div>
    </div>
  );
}
