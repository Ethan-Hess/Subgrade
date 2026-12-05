import { useRef, type ReactNode } from "react";

export interface TabItem<T extends string = string> {
  id: T;
  label: string;
  tabId?: string;
  panelId?: string;
}

export interface TabsProps<T extends string = string> {
  tabs: readonly TabItem<T>[];
  activeId: T;
  onChange: (id: T) => void;
  ariaLabel: string;
  children: ReactNode;
  className?: string;
}

export function Tabs<T extends string = string>({
  tabs,
  activeId,
  onChange,
  ariaLabel,
  children,
  className,
}: TabsProps<T>) {
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") {
      return;
    }
    e.preventDefault();
    const idx = tabs.findIndex((t) => t.id === activeId);
    if (idx === -1 || tabs.length === 0) return;
    const delta = e.key === "ArrowRight" ? 1 : -1;
    const next = tabs[(idx + delta + tabs.length) % tabs.length]!;
    onChange(next.id);
    tabRefs.current[next.id]?.focus();
  };

  return (
    <div className={["sg-tabs", className].filter(Boolean).join(" ")}>
      <div
        className="sg-tablist"
        role="tablist"
        aria-label={ariaLabel}
        style={{ gridTemplateColumns: `repeat(${Math.max(1, tabs.length)}, 1fr)` }}
        onKeyDown={handleKeyDown}
      >
        {tabs.map((tab) => {
          const isActive = tab.id === activeId;
          const tabDomId = tab.tabId ?? `sg-tab-${tab.id}`;
          const panelDomId = tab.panelId ?? `sg-panel-${tab.id}`;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[tab.id] = el;
              }}
              id={tabDomId}
              type="button"
              role="tab"
              aria-controls={panelDomId}
              aria-selected={isActive}
              tabIndex={isActive ? 0 : -1}
              className={`sg-tab ${isActive ? "is-active" : ""}`}
              onClick={() => onChange(tab.id)}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      {children}
    </div>
  );
}

export interface SegmentedOption<T extends string = string> {
  value: T;
  label: string;
  title?: string;
}

export interface SegmentedControlProps<T extends string = string> {
  ariaLabel: string;
  value: T;
  options: readonly SegmentedOption<T>[];
  onChange: (nextValue: T) => void;
  className?: string;
}

export function SegmentedControl<T extends string = string>({
  ariaLabel,
  value,
  options,
  onChange,
  className,
}: SegmentedControlProps<T>) {
  return (
    <div
      className={["sg-segmented", className].filter(Boolean).join(" ")}
      role="group"
      aria-label={ariaLabel}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            title={opt.title}
            aria-pressed={active}
            className={`sg-segmented__btn ${active ? "active" : ""}`}
            onClick={() => onChange(opt.value)}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div className={["sg-empty-state", className].filter(Boolean).join(" ")}>
      {icon && <div className="sg-empty-state__icon">{icon}</div>}
      <strong className="sg-empty-state__title">{title}</strong>
      <p className="sg-empty-state__desc">{description}</p>
      {action && <div className="sg-empty-state__action">{action}</div>}
    </div>
  );
}
