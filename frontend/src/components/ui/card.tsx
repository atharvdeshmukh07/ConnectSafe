"use client";

import * as React from "react";

const BASE =
  "rounded-3xl border border-white/[0.08] bg-[#0d1424]/90 backdrop-blur-xl shadow-xl transition-all duration-300";

const VARIANT_CLASSES: Record<string, string> = {
  default: "p-6 sm:p-8",
  compact: "p-4 sm:p-6",
  elevated: "p-6 sm:p-8 shadow-2xl border-white/[0.12]",
};

const HEADER = "flex flex-col space-y-1.5 sm:space-y-2 sm:flex-row sm:items-start";
const HEADER_ALIGNED: Record<string, string> = {
  start: "sm:text-left sm:items-start",
  center: "sm:text-center sm:items-center",
  between: "sm:justify-between sm:items-center",
};

const TITLE = "text-2xl font-bold text-white tracking-tight sm:text-3xl";
const DESCRIPTION = "text-sm text-slate-400";
const CONTENT = "space-y-4";
const FOOTER = "mt-6 sm:mt-8 flex items-center gap-4 border-t border-white/[0.06] pt-6";

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "compact" | "elevated";
}

export function Card({ className, variant = "default", ...props }: CardProps) {
  return <div className={`${BASE} ${VARIANT_CLASSES[variant]} ${className ?? ""}`} {...props} />;
}
export function CardHeader({
  className,
  aligned = "start",
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { aligned?: "start" | "center" | "between" }) {
  return (
    <div className={`${HEADER} ${HEADER_ALIGNED[aligned]} ${className ?? ""}`} {...props} />
  );
}
export function CardTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h3 className={`${TITLE} ${className ?? ""}`} {...props} />;
}
export function CardDescription({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={`${DESCRIPTION} ${className ?? ""}`} {...props} />;
}
export function CardContent({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={`${CONTENT} ${className ?? ""}`} {...props} />;
}
export function CardFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={`${FOOTER} ${className ?? ""}`} {...props} />;
}
