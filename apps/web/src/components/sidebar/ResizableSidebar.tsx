import { useEffect, useRef, useState, type ReactNode } from "react";

const STORAGE_KEY = "subgrade:sidebar-width";
const MIN_WIDTH = 280;
const MAX_WIDTH = 440;
const DEFAULT_WIDTH = 312;

function clampWidth(width: number): number {
  return Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, Math.round(width)));
}

function readStoredWidth(): number {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_WIDTH;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? clampWidth(parsed) : DEFAULT_WIDTH;
  } catch {
    return DEFAULT_WIDTH;
  }
}

export function ResizableSidebar({ children }: { children: ReactNode }) {
  const [width, setWidth] = useState<number>(() =>
    typeof window !== "undefined" ? readStoredWidth() : DEFAULT_WIDTH,
  );
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef<{ x: number; startWidth: number } | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, String(width));
    } catch {
      // Ignore storage failures
    }
  }, [width]);

  useEffect(() => {
    if (!dragging) return;

    const onPointerMove = (e: MouseEvent) => {
      const start = dragStartRef.current;
      if (!start) return;
      const deltaX = start.x - e.clientX;
      setWidth(clampWidth(start.startWidth + deltaX));
    };

    const onPointerUp = () => {
      setDragging(false);
      dragStartRef.current = null;
    };

    window.addEventListener("mousemove", onPointerMove);
    window.addEventListener("mouseup", onPointerUp);
    return () => {
      window.removeEventListener("mousemove", onPointerMove);
      window.removeEventListener("mouseup", onPointerUp);
    };
  }, [dragging]);

  return (
    <div
      className="sidebar-shell"
      style={{ ["--sg-sidebar-width" as string]: `${width}px` }}
    >
      <div
        role="separator"
        tabIndex={0}
        aria-orientation="vertical"
        aria-label="Resize Sidebar"
        aria-valuemin={MIN_WIDTH}
        aria-valuemax={MAX_WIDTH}
        aria-valuenow={width}
        className={`sidebar-resizer ${dragging ? "is-dragging" : ""}`}
        onMouseDown={(e) => {
          e.preventDefault();
          dragStartRef.current = { x: e.clientX, startWidth: width };
          setDragging(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") {
            e.preventDefault();
            setWidth((w) => clampWidth(w + 16));
          } else if (e.key === "ArrowRight") {
            e.preventDefault();
            setWidth((w) => clampWidth(w - 16));
          }
        }}
      />
      {children}
    </div>
  );
}
