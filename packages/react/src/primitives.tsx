/**
 * The few building blocks the components need (checkbox, popover, menu, dialog), kept small and
 * dependency-free. They are exported too, for toolbars that should match the table.
 */
import {
  type ButtonHTMLAttributes,
  type CSSProperties,
  type InputHTMLAttributes,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { cx } from "./context";

/** A native checkbox that can show the mixed (indeterminate) state. */
export function Checkbox({
  indeterminate,
  className,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & { indeterminate?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => {
    if (ref.current) ref.current.indeterminate = !!indeterminate;
  }, [indeterminate]);
  return (
    <input
      ref={ref}
      type="checkbox"
      className={cx("gw-checkbox", className)}
      data-part="checkbox"
      aria-checked={indeterminate ? "mixed" : undefined}
      {...props}
    />
  );
}

export function Button({
  variant = "outline",
  className,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "outline" | "ghost" | "primary" | "link" }) {
  return (
    <button
      type={type}
      className={cx("gw-button", className)}
      data-part="button"
      data-variant={variant}
      {...props}
    />
  );
}

/** Closes on Escape or a pointer press outside `refs`. */
function useDismiss(
  open: boolean,
  refs: RefObject<HTMLElement | null>[],
  close: (returnFocus: boolean) => void,
) {
  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (refs.some((r) => r.current?.contains(e.target as Node))) return;
      close(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        close(true);
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, refs, close]);
}

/** What a menu's trigger gets: spread it onto the `<button>` that opens the menu. */
export type MenuTriggerProps = {
  ref: RefObject<HTMLButtonElement | null>;
  "aria-expanded": boolean;
  "aria-controls": string;
  "aria-haspopup": "menu";
  onClick: () => void;
  onKeyDown?: (e: ReactKeyboardEvent<HTMLButtonElement>) => void;
};

export type MenuItem =
  | {
      kind?: "item";
      id: string;
      label: ReactNode;
      description?: ReactNode;
      icon?: ReactNode;
      disabled?: boolean;
      onSelect: () => void;
    }
  | {
      kind: "radio";
      id: string;
      label: ReactNode;
      checked: boolean;
      onSelect: () => void;
      description?: ReactNode;
    }
  | { kind: "label"; id: string; label: ReactNode }
  | { kind: "separator"; id: string };

type Placement = { side: "bottom" | "top"; align: "end" | "start"; space: number };
const EDGE = 8;

/**
 * Where a menu fits: below its trigger unless there is more room above (a trigger in a footer), and
 * aligned to the trigger's end edge unless that runs off the screen. `space` is the height it may use.
 */
function place(trigger: HTMLElement, menu: HTMLElement): Placement {
  const t = trigger.getBoundingClientRect();
  const m = menu.getBoundingClientRect();
  const below = window.innerHeight - t.bottom - EDGE;
  const above = t.top - EDGE;
  const side = m.height > below && above > below ? "top" : "bottom";
  const rtl = getComputedStyle(trigger).direction === "rtl";
  // The menu's far edge when it lines up with the trigger's end, then with its start.
  const fitsEnd = rtl ? t.left + m.width <= window.innerWidth - EDGE : t.right - m.width >= EDGE;
  const fitsStart = rtl ? t.right - m.width >= EDGE : t.left + m.width <= window.innerWidth - EDGE;
  return { side, align: fitsEnd || !fitsStart ? "end" : "start", space: side === "top" ? above : below };
}

/**
 * A menu button (WAI-ARIA menu pattern): arrow keys, Home and End move between items, Enter or
 * Space picks one, Escape closes and returns focus. Radio items keep the menu open. It opens below
 * the trigger, or above it when there is more room there, and never wider than the screen.
 */
export function Menu({
  trigger,
  label,
  items,
  fullWidth,
  className,
}: {
  trigger: (props: MenuTriggerProps) => ReactNode;
  label: string;
  items: MenuItem[];
  /** The trigger fills its container's width and the menu matches it (a card or sheet footer). */
  fullWidth?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [placement, setPlacement] = useState<Placement | null>(null);
  const [focusFirst, setFocusFirst] = useState<"first" | "last">("first");
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const refs = useRef([button, list]).current;
  const close = useCallback((returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) button.current?.focus();
  }, []);
  useDismiss(open, refs, close);
  // Measured before the first paint, so the menu never shows on the wrong side first.
  useLayoutEffect(() => {
    if (!open) {
      setPlacement(null);
      return;
    }
    const measure = () => {
      if (button.current && list.current) setPlacement(place(button.current, list.current));
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [open]);
  const enabled = useCallback(
    () => [
      ...(list.current?.querySelectorAll<HTMLElement>("[role^='menuitem']:not([aria-disabled='true'])") ??
        []),
    ],
    [],
  );
  useEffect(() => {
    if (!open) return;
    const all = enabled();
    const target =
      focusFirst === "last"
        ? all[all.length - 1]
        : (all.find((el) => el.getAttribute("aria-checked") === "true") ?? all[0]);
    target?.focus();
  }, [open, focusFirst, enabled]);

  const onListKey = (e: ReactKeyboardEvent) => {
    const all = enabled();
    const i = all.indexOf(document.activeElement as HTMLElement);
    const go = (n: number) => {
      e.preventDefault();
      all[(n + all.length) % all.length]?.focus();
    };
    if (e.key === "ArrowDown") go(i + 1);
    else if (e.key === "ArrowUp") go(i - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(all.length - 1);
    else if (e.key === "Tab") close(false);
  };

  return (
    <span className="gw-anchor" data-part="anchor" data-full-width={fullWidth || undefined}>
      {trigger({
        ref: button,
        "aria-expanded": open,
        "aria-controls": id,
        "aria-haspopup": "menu",
        onClick: () => {
          setFocusFirst("first");
          setOpen((o) => !o);
        },
        onKeyDown: (e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setFocusFirst(e.key === "ArrowUp" ? "last" : "first");
            setOpen(true);
          }
        },
      })}
      {open && (
        <div
          ref={list}
          id={id}
          role="menu"
          aria-label={label}
          tabIndex={-1}
          className={cx("gw-menu", className)}
          data-part="menu"
          data-side={placement?.side}
          data-align={placement?.align}
          style={placement ? ({ "--gw-menu-space": `${placement.space}px` } as CSSProperties) : undefined}
          onKeyDown={onListKey}
        >
          {items.map((item) => {
            if (item.kind === "separator")
              return <hr key={item.id} className="gw-menu-separator" data-part="menu-separator" />;
            if (item.kind === "label")
              return (
                <div key={item.id} className="gw-menu-label" data-part="menu-label" role="presentation">
                  {item.label}
                </div>
              );
            const radio = item.kind === "radio";
            const disabled = !radio && item.disabled;
            const pick = () => {
              if (disabled) return;
              item.onSelect();
              if (!radio) close(true);
            };
            return (
              <div
                key={item.id}
                role={radio ? "menuitemradio" : "menuitem"}
                aria-checked={radio ? item.checked : undefined}
                aria-disabled={disabled || undefined}
                tabIndex={-1}
                className="gw-menu-item"
                data-part="menu-item"
                data-kind={radio ? "radio" : "item"}
                onClick={pick}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    pick();
                  }
                }}
              >
                {!radio && item.icon}
                {radio && (
                  <span
                    className="gw-radio-mark"
                    data-checked={item.checked || undefined}
                    aria-hidden="true"
                  />
                )}
                <span className="gw-menu-item-text">
                  <span className="gw-menu-item-label">{item.label}</span>
                  {item.description && <span className="gw-menu-item-description">{item.description}</span>}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </span>
  );
}

/**
 * A centred modal on the native `<dialog>` element: the browser traps focus and makes the page
 * behind it inert; Escape closes it and focus returns to whatever opened it. On narrow screens the
 * styles turn it into a bottom sheet. Gridworks has no side drawers.
 */
export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  steps,
  className,
  closeLabel = "Close",
  closeIcon,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  /** A step indicator under the title, for a flow in phases. */
  steps?: ReactNode;
  className?: string;
  closeLabel?: string;
  closeIcon?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descId = useId();
  const opener = useRef<Element | null>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      opener.current = document.activeElement;
      if (typeof d.showModal === "function") d.showModal();
      else d.setAttribute("open", "");
    } else if (!open && d.open) {
      if (typeof d.close === "function") d.close();
      else d.removeAttribute("open");
      (opener.current as HTMLElement | null)?.focus?.();
    }
  }, [open]);
  return (
    <dialog
      ref={ref}
      className={cx("gw-dialog", className)}
      data-part="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      onCancel={(e) => {
        e.preventDefault();
        onOpenChange(false);
      }}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        // A menu or other control inside handles its own Escape first.
        if (e.defaultPrevented) return;
        e.preventDefault();
        onOpenChange(false);
      }}
    >
      {open && (
        <div className="gw-dialog-body" data-part="dialog-body">
          <header className="gw-dialog-header" data-part="dialog-header">
            <h2 id={titleId} className="gw-dialog-title">
              {title}
            </h2>
            {description && (
              <p id={descId} className="gw-dialog-description">
                {description}
              </p>
            )}
            {steps}
            <Button
              variant="ghost"
              className="gw-dialog-close"
              aria-label={closeLabel}
              onClick={() => onOpenChange(false)}
            >
              {closeIcon}
            </Button>
          </header>
          <div className="gw-dialog-content" data-part="dialog-content">
            {children}
          </div>
          {footer && (
            <footer className="gw-dialog-footer" data-part="dialog-footer">
              {footer}
            </footer>
          )}
        </div>
      )}
    </dialog>
  );
}

/** "Step 2 of 3" with the step names: where a stepped modal is. */
export function Steps({
  steps,
  current,
  label,
}: {
  steps: readonly string[];
  current: number;
  label: string;
}) {
  return (
    <ol className="gw-steps" data-part="steps" aria-label={label}>
      {steps.map((name, i) => (
        <li
          key={name}
          className="gw-step"
          data-state={i < current ? "done" : i === current ? "current" : "next"}
          aria-current={i === current ? "step" : undefined}
        >
          <span className="gw-step-number" aria-hidden="true">
            {i + 1}
          </span>
          <span className="gw-step-name">{name}</span>
        </li>
      ))}
    </ol>
  );
}
