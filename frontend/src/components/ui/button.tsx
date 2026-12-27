"use client";

import * as React from "react";

const VARIANT_CLASSES: Record<string, string> = {
  primary:
    "bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white shadow-lg shadow-sky-500/25 active:scale-[0.98]",
  secondary:
    "bg-[#162035] border border-white/[0.12] text-slate-200 hover:bg-[#1e2a47] hover:border-white/20 active:scale-[0.98]",
  outline:
    "border border-white/[0.12] bg-transparent text-slate-200 hover:bg-white/5 hover:border-white/20 active:scale-[0.98]",
  ghost: "bg-transparent text-slate-400 hover:bg-white/[0.05] hover:text-white active:scale-[0.98]",
  danger:
    "bg-red-600/10 border border-red-500/30 text-red-400 hover:bg-red-600/20 hover:border-red-500/50 active:scale-[0.98]",
};

const SIZE_CLASSES: Record<string, string> = {
  sm: "h-9 px-3 text-xs",
  md: "h-11 px-4 text-sm",
  lg: "h-14 px-6 text-sm font-semibold",
};

const BASE =
  "inline-flex items-center justify-center rounded-xl font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/50 disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed";

interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  loading?: boolean;
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", loading, children, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={`${BASE} ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className ?? ""}`}
        disabled={props.disabled || loading}
        {...props}
      >
        {loading && (
          <span className="mr-2 w-4 h-4 border-current border-2 rounded-full animate-spin shrink-0" />
        )}
        {children}
      </button>
    );
  },
);

Button.displayName = "Button";

export { Button };
