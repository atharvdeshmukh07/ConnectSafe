"use client";

import * as React from "react";
import { ChevronDown } from "lucide-react";

const BASE =
  "flex min-h-[44px] w-full rounded-xl border border-white/[0.12] bg-[#162035] px-4 py-3 text-sm text-slate-100 focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 cursor-pointer appearance-none transition-all disabled:bg-[#0f172a] disabled:text-slate-500";

const VARIANT_CLASSES: Record<string, string> = {
  default: "",
  error: "border-red-500/30 focus:border-red-500 focus:ring-red-500/20",
};

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  variant?: "default" | "error";
}

export function Select({ className, variant = "default", children, ...props }: SelectProps) {
  return (
    <div className="relative">
      <select className={`${BASE} ${VARIANT_CLASSES[variant]} ${className ?? ""}`} {...props}>
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400"
      />
    </div>
  );
}
