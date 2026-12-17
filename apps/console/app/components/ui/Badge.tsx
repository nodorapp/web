const variantClasses = {
  neutral: "bg-bg text-muted",
  primary: "bg-primary/10 text-primary",
  success: "bg-success/10 text-success",
  warning: "bg-warning/15 text-warning-ink",
  danger: "bg-danger/10 text-danger",
} as const;

export function Badge({
  variant = "neutral",
  children,
}: {
  variant?: keyof typeof variantClasses;
  children: React.ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${variantClasses[variant]}`}
    >
      {children}
    </span>
  );
}
