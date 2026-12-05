import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export function Button({
  variant = "secondary",
  size = "sm",
  type = "button",
  className,
  children,
  ...rest
}: ButtonProps) {
  const classes = [`sg-btn`, `sg-btn--${variant}`, `sg-btn--${size}`, className]
    .filter(Boolean)
    .join(" ");
  return (
    <button type={type} className={classes} {...rest}>
      {children}
    </button>
  );
}

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  "aria-label": string;
  active?: boolean;
  size?: "sm" | "md";
}

export function IconButton({
  active = false,
  size = "md",
  type = "button",
  className,
  children,
  ...rest
}: IconButtonProps) {
  const classes = [
    "sg-icon-btn",
    size === "sm" ? "sg-icon-btn--sm" : "",
    active ? "is-active" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <button type={type} className={classes} aria-pressed={active || undefined} {...rest}>
      {children}
    </button>
  );
}

export type BadgeTone = "neutral" | "pass" | "warning" | "error" | "info";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
}

export function Badge({ tone = "neutral", className, children, ...rest }: BadgeProps) {
  const classes = ["sg-badge", `sg-badge--${tone}`, className].filter(Boolean).join(" ");
  return (
    <span className={classes} {...rest}>
      {children}
    </span>
  );
}

export interface PanelSectionProps extends HTMLAttributes<HTMLElement> {
  title?: string;
  children: ReactNode;
}

export function PanelSection({ title, className, children, ...rest }: PanelSectionProps) {
  const classes = ["sg-panel-section", className].filter(Boolean).join(" ");
  return (
    <section className={classes} {...rest}>
      {title && <h3 className="sg-panel-section__title">{title}</h3>}
      {children}
    </section>
  );
}

export type GapSize = 1 | 2 | 3 | 4;

export interface StackProps extends HTMLAttributes<HTMLDivElement> {
  gap?: GapSize;
}

export function Stack({ gap = 2, className, children, ...rest }: StackProps) {
  const classes = ["sg-stack", `sg-gap-${gap}`, className].filter(Boolean).join(" ");
  return (
    <div className={classes} {...rest}>
      {children}
    </div>
  );
}

export function Inline({ gap = 2, className, children, ...rest }: StackProps) {
  const classes = ["sg-inline", `sg-gap-${gap}`, className].filter(Boolean).join(" ");
  return (
    <div className={classes} {...rest}>
      {children}
    </div>
  );
}

export function Divider() {
  return <div className="sg-divider" role="separator" />;
}

export function FloatingBar({ className, children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  const classes = ["sg-floating-bar", className].filter(Boolean).join(" ");
  return (
    <div className={classes} {...rest}>
      {children}
    </div>
  );
}

export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  const classes = ["sg-select", className].filter(Boolean).join(" ");
  return (
    <select className={classes} {...rest}>
      {children}
    </select>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="sg-kbd">{children}</kbd>;
}

export interface ListRowButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
}

export function ListRowButton({
  active = false,
  type = "button",
  className,
  children,
  ...rest
}: ListRowButtonProps) {
  const classes = ["sg-list-row-btn", active ? "is-active" : "", className]
    .filter(Boolean)
    .join(" ");
  return (
    <button type={type} className={classes} {...rest}>
      {children}
    </button>
  );
}

export interface ChipButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
}

export function ChipButton({
  active = false,
  type = "button",
  className,
  children,
  ...rest
}: ChipButtonProps) {
  const classes = ["sg-chip", active ? "is-active" : "", className].filter(Boolean).join(" ");
  return (
    <button type={type} className={classes} aria-pressed={active || undefined} {...rest}>
      {children}
    </button>
  );
}
