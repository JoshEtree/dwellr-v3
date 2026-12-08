import React from "react";
import {
  AlertCircle,
  CheckCircle2,
  Info,
  X,
} from "lucide-react";

export type ToastTone = "ok" | "err" | "info";

export interface ToastItem {
  id: string;
  message: string;
  tone: ToastTone;
}

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span
      className={`font-display inline-flex items-baseline text-2xl font-extrabold tracking-tight select-none ${className}`}
      aria-label="Dwellr.v4"
    >
      <span className="text-[#1A73E8]">D</span>
      <span className="text-[#1E9E5A]">w</span>
      <span className="text-stone-900">e</span>
      <span className="text-amber-600">l</span>
      <span className="text-[#1A73E8]">l</span>
      <span className="text-[#1E9E5A]">r</span>
      <span className="ml-0.5 text-sm font-bold text-stone-500">.v4</span>
    </span>
  );
}

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "ok";
  size?: "md" | "sm";
}

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  children,
  ...rest
}: ButtonProps) {
  const base =
    "inline-flex items-center justify-center gap-2 font-medium whitespace-nowrap shrink-0 rounded-xl transition-colors disabled:opacity-50 disabled:pointer-events-none cursor-pointer";
  const sizes =
    size === "sm" ? "min-h-[40px] px-3.5 py-2 text-xs" : "min-h-[44px] px-4 py-2.5 text-sm";
  const variants: Record<NonNullable<ButtonProps["variant"]>, string> = {
    primary: "bg-brand text-white hover:bg-blue-700",
    ok: "bg-ok text-white hover:bg-emerald-700",
    secondary: "border border-stone-200 bg-white text-stone-800 hover:bg-stone-50",
    ghost: "text-stone-700 hover:bg-stone-100",
    danger: "bg-red-600 text-white hover:bg-red-700",
  };
  return (
    <button className={`${base} ${sizes} ${variants[variant]} ${className}`} {...rest}>
      {children}
    </button>
  );
}

export function Input({
  className = "",
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={`min-h-[44px] w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-brand focus:outline-none ${className}`}
      {...props}
    />
  );
}

export function StatusBadge({
  tone,
  icon,
  label,
}: {
  tone: "ok" | "brand" | "warn" | "err" | "muted";
  icon?: React.ReactNode;
  label: string;
}) {
  const styles: Record<typeof tone, string> = {
    ok: "bg-emerald-50 text-ok border-emerald-200",
    brand: "bg-blue-50 text-brand border-blue-200",
    warn: "bg-amber-50 text-amber-800 border-amber-200",
    err: "bg-red-50 text-red-700 border-red-200",
    muted: "bg-stone-100 text-stone-700 border-stone-200",
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium whitespace-nowrap ${styles[tone]}`}
    >
      {icon}
      <span>{label}</span>
    </span>
  );
}

export function ToastViewport({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-4 z-50 mx-auto flex max-w-md flex-col gap-2 px-4"
    >
      {toasts.map((t) => {
        const icon =
          t.tone === "ok" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-ok" />
          ) : t.tone === "err" ? (
            <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
          ) : (
            <Info className="h-4 w-4 shrink-0 text-brand" />
          );
        return (
          <div
            key={t.id}
            className="pointer-events-auto flex items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white px-4 py-3 text-sm font-medium text-stone-900 shadow-lg"
          >
            <div className="flex items-center gap-2.5">
              {icon}
              <span>{t.message}</span>
            </div>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              aria-label="Dismiss notification"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-stone-400 hover:bg-stone-100 hover:text-stone-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
