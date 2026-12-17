import type { ButtonHTMLAttributes } from "react";

const variantClasses = {
  primary:
    "bg-primary text-white shadow-sm hover:bg-primary-hover disabled:opacity-50 disabled:pointer-events-none",
  secondary:
    "border border-border bg-surface text-fg hover:bg-bg disabled:opacity-50 disabled:pointer-events-none",
  ghost: "text-muted hover:bg-bg hover:text-fg disabled:opacity-50 disabled:pointer-events-none",
  danger: "text-danger hover:bg-danger/10 disabled:opacity-50 disabled:pointer-events-none",
} as const;

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof variantClasses }) {
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${variantClasses[variant]} ${className}`}
    />
  );
}
