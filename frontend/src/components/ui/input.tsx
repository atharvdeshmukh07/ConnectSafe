"use client";

import * as React from "react";

const BASE =
  "flex min-h-[44px] w-full rounded-xl border border-white/[0.12] bg-[#162035] px-4 py-3 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 transition-all disabled:bg-[#0f172a] disabled:text-slate-500 disabled:cursor-not-allowed";

const VARIANT_CLASSES: Record<string, string> = {
  default: "",
  error: "border-red-500/30 focus:border-red-500 focus:ring-red-500/20 placeholder-red-400/20",
  success: "border-emerald-500/30 focus:border-emerald-500 focus:ring-emerald-500/20",
};

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  variant?: "default" | "error" | "success";
}

export function Input({ className, variant = "default", ...props }: InputProps) {
  return (
    <input
      className={`${BASE} ${VARIANT_CLASSES[variant]} ${className ?? ""}`}
      {...props}
    />
  );
}
