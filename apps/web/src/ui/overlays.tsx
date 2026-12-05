import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { IconClose } from "./icons.js";
import { Button, IconButton } from "./primitives.js";

export type DialogSize = "sm" | "md" | "lg";

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  size?: DialogSize;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}

/**
 * Accessible modal dialog with Escape dismissal, backdrop click close,
 * and automatic focus restoration on close.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  size = "md",
  children,
  footer,
  className,
}: DialogProps) {
  const titleId = useId();
  const descId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const prevFocused = document.activeElement as HTMLElement | null;
    const frame = requestAnimationFrame(() => {
      const autoFocusTarget =
        panelRef.current?.querySelector<HTMLElement>("[data-autofocus], input, select, button") ??
        panelRef.current;
      autoFocusTarget?.focus();
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKeyDown);
      prevFocused?.focus?.();
    };
  }, [open]);

  if (!open) {
    return null;
  }

  return (
    <div
      className="sg-dialog-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={panelRef}
        className={["sg-dialog", `sg-dialog--${size}`, className].filter(Boolean).join(" ")}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
      >
        <div className="sg-dialog__header">
          <div className="sg-dialog__titles">
            <h2 id={titleId} className="sg-dialog__title">
              {title}
            </h2>
            {description && (
              <p id={descId} className="sg-dialog__desc">
                {description}
              </p>
            )}
          </div>
          <IconButton size="sm" aria-label={`Close ${title}`} onClick={onClose}>
            <IconClose />
          </IconButton>
        </div>

        <div className="sg-dialog__body">{children}</div>

        {footer && <div className="sg-dialog__footer">{footer}</div>}
      </div>
    </div>
  );
}

export interface PopoverProps {
  open: boolean;
  onClose: () => void;
  anchor: ReactNode;
  align?: "left" | "right";
  placement?: "bottom" | "top";
  ariaLabel: string;
  children: ReactNode;
  className?: string;
}

export function Popover({
  open,
  onClose,
  anchor,
  align = "right",
  placement = "bottom",
  ariaLabel,
  children,
  className,
}: PopoverProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onCloseRef.current();
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onCloseRef.current();
      }
    };

    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="sg-popover-anchor">
      {anchor}
      {open && (
        <div
          className={[
            "sg-popover",
            `sg-popover--align-${align}`,
            `sg-popover--place-${placement}`,
            className,
          ]
            .filter(Boolean)
            .join(" ")}
          role="dialog"
          aria-label={ariaLabel}
        >
          {children}
        </div>
      )}
    </div>
  );
}

export type ToastTone = "info" | "pass" | "warning" | "error";

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone?: ToastTone;
  actionLabel?: string;
  onAction?: () => void;
  durationMs?: number;
}

interface ToastContextValue {
  pushToast: (toast: Omit<ToastItem, "id">) => void;
  dismissToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue>({
  pushToast: () => {},
  dismissToast: () => {},
});

export function useToast(): ToastContextValue {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastItem, "id">) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const durationMs = toast.durationMs ?? 4200;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      if (durationMs > 0) {
        window.setTimeout(() => {
          dismissToast(id);
        }, durationMs);
      }
    },
    [dismissToast],
  );

  const value = useMemo(() => ({ pushToast, dismissToast }), [pushToast, dismissToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="sg-toast-viewport" role="region" aria-label="Notifications" aria-live="polite">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`sg-toast sg-toast--${toast.tone ?? "info"}`}
            role="status"
          >
            <div className="sg-toast__content">
              <strong className="sg-toast__title">{toast.title}</strong>
              {toast.description && <p className="sg-toast__desc">{toast.description}</p>}
            </div>
            <div className="sg-toast__actions">
              {toast.actionLabel && toast.onAction && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    toast.onAction?.();
                    dismissToast(toast.id);
                  }}
                >
                  {toast.actionLabel}
                </Button>
              )}
              <IconButton
                size="sm"
                aria-label="Dismiss notification"
                onClick={() => dismissToast(toast.id)}
              >
                <IconClose />
              </IconButton>
            </div>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
