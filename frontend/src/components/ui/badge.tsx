"use client";

import * as React from "react";

const BASE =
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider transition-colors";

const VARIANT_CLASSES: Record<string, string> = {
  default: "border-white/[0.12] bg-white/[0.04] text-slate-300",
  secondary: "border-white/[0.12] bg-white/[0.04] text-slate-400 hover:bg-white/[0.08]",
  destructive: "border-red-500/30 bg-red-500/10 text-red-400",
  outline: "border-white/[0.2] bg-transparent text-slate-200",
  success: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
  warning: "border-amber-500/30 bg-amber-500/10 text-amber-400",
  sky: "border-sky-500/30 bg-sky-500/10 text-sky-400",
  emerald: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
  purple: "border-purple-500/30 bg-purple-500/10 text-purple-400",
};

interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "secondary" | "destructive" | "outline" | "success" | "warning" | "sky" | "emerald" | "purple";
}

export function Badge({ className, variant = "default", ...props }: BadgeProps) {
  return <div className={`${BASE} ${VARIANT_CLASSES[variant]} ${className ?? ""}`} {...props} />;
}
