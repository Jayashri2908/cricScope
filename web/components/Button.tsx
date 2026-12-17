import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost";
type Size = "sm" | "md" | "lg";

const BASE = "btn";
const VARIANTS: Record<Variant, string> = {
  primary: "btn-primary",
  secondary: "btn-secondary",
  ghost: "btn-ghost",
};
const SIZES: Record<Size, string> = {
  sm: "btn-sm button-sm",
  md: "btn-md button-md",
  lg: "btn-lg button-lg",
};

export function buttonClass(variant: Variant = "secondary", size: Size = "md", className = "") {
  return [BASE, VARIANTS[variant], SIZES[size], className].filter(Boolean).join(" ");
}

/** Styled anchor-styled button that renders as <button> (client handlers). */
export function Button({
  variant = "secondary",
  size = "md",
  className = "",
  children,
  ...rest
}: ComponentProps<"button"> & { variant?: Variant; size?: Size }) {
  return (
    <button className={buttonClass(variant, size, className)} {...rest}>
      {children}
    </button>
  );
}

/** Next/link version of Button — use for all internal navigation. */
export function LinkButton({
  href,
  variant = "secondary",
  size = "md",
  className = "",
  children,
  ...rest
}: Omit<ComponentProps<typeof Link>, "className"> & {
  variant?: Variant;
  size?: Size;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={buttonClass(variant, size, className)} {...rest}>
      {children}
    </Link>
  );
}

/** Square icon-only button (uses .btn-icon). */
export function IconButton({
  className = "",
  label,
  children,
  ...rest
}: ComponentProps<"button"> & { label: string }) {
  return (
    <button type="button" aria-label={label} title={label} className={`btn-icon ${className}`} {...rest}>
      {children}
    </button>
  );
}
