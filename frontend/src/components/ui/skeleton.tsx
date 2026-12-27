"use client";

import * as React from "react";

const VARIANTS: Record<string, string> = {
  text: "h-4 w-full rounded-md animate-shimmer",
  text_sm: "h-3 w-3/4 rounded-md animate-shimmer",
  text_lg: "h-5 w-full rounded-md animate-shimmer",
  button: "h-11 w-48 rounded-xl animate-shimmer",
  card: "h-64 w-full rounded-3xl animate-shimmer",
  circle: "h-8 w-8 rounded-full animate-shimmer",
  pulse: "h-4 w-full rounded-md animate-pulse-glow",
};

interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: keyof typeof VARIANTS;
  className?: string;
  style?: React.CSSProperties;
}

export function Skeleton({ variant = "text", className, style, ...props }: SkeletonProps) {
  return (
    <div
      className={`${VARIANTS[variant]} ${className ?? ""}`}
      style={style}
      {...props}
    />
  );
}
