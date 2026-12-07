/**
 * ViewMenu: a button that opens the table's own settings in a centred modal (a bottom sheet on
 * narrow screens). Show and hide columns, reorder them (drag the
 * handle, Alt+Up/Down on a row, or the arrow buttons), pin them to the start, pick the row density,
 * save the view under a name, switch between saved views, and reset. Everything goes to the view.
 */
import { type FormEvent, useId, useState } from "react";
import type { TableColumn } from "./columns";
import { cx, type Icons, useSettings } from "./context";
import type { Labels } from "./labels";
import { Button, Checkbox, Dialog } from "./primitives";
import type { Density, TableView } from "./use-table-view";

export type ViewMenuProps = {
  /** Any table's columns (only `id`, `header` and `hideable` are read). */
  columns: readonly Pick<TableColumn<never>, "id" | "header" | "hideable">[];
  view: TableView;
  /** Offer named views. Default true. */
  savedViews?: boolean;
  /** An icon-only trigger (narrow toolbars). */
  compact?: boolean;
  labels?: Partial<Labels>;
  icons?: Partial<Icons>;
  className?: string;
};

export function ViewMenu({
  columns,
  view,
  savedViews = true,
  compact,
  labels,
  icons,
  className,
}: ViewMenuProps) {
  const { labels: l, icons: ic } = useSettings(labels, icons);
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [name, setName] = useState("");
  const ids = { density: useId(), name: useId(), columns: useId() };
  const byId = new Map(columns.map((c) => [c.id, c]));
  const order = view.state.order.filter((id) => byId.get(id) && byId.get(id)?.hideable !== false);
  const hiddenCount = view.state.hidden.filter((id) => byId.has(id)).length;
  const densities: [Density, string][] = [
    ["compact", l.densityCompact],
    ["comfortable", l.densityComfortable],
    ["spacious", l.densitySpacious],
  ];
  const Cols = ic.columns;
  const Chevron = ic.chevronDown;
  const Handle = ic.dragHandle;
  const PinIcon = ic.pin;
  const UnpinIcon = ic.unpin;
  const Up = ic.moveUp;
  const Down = ic.moveDown;
  const Reset = ic.resetView;
  const Remove = ic.remove;

  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    view.saveView(name);
    setName("");
  };

  const [open, setOpen] = useState(false);
  const Close = ic.close;

  return (
    <>
      <Button
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={l.viewMenuLabel(hiddenCount)}
        className={cx(compact && "gw-icon-button", className)}
        onClick={() => setOpen(true)}
      >
        <Cols className="gw-icon" aria-hidden="true" />
        {!compact && (
          <>
            {l.view}
            {view.activeView && (
              <span className="gw-badge">
                {view.activeView}
                {view.activeViewModified && ` (${l.modified})`}
              </span>
            )}
            <Chevron className="gw-icon" aria-hidden="true" />
          </>
        )}
      </Button>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title={l.viewTitle}
        description={l.viewDescription}
        className="gw-view-dialog"
        closeLabel={l.close}
        closeIcon={<Close className="gw-icon" aria-hidden="true" />}
        footer={
          <>
            <Button
              variant="ghost"
              className="gw-reset-view"
              disabled={!view.customised}
              onClick={view.reset}
            >
              <Reset className="gw-icon" aria-hidden="true" />
              {l.resetView}
            </Button>
            <Button variant="primary" onClick={() => setOpen(false)}>
              {l.done}
            </Button>
          </>
        }
      >
        <p className="gw-menu-label" id={ids.columns}>
          {l.columns} <span className="gw-hint">· {l.reorderHint}</span>
        </p>
        <ul aria-labelledby={ids.columns} className="gw-view-columns">
          {order.map((id, i) => {
            const c = byId.get(id) as (typeof columns)[number];
            const shown = !view.state.hidden.includes(id);
            const pinned = view.state.pinned.includes(id);
            return (
              <li
                key={id}
                draggable
                data-dragging={drag === id || undefined}
                data-drop-target={over === id || undefined}
                className="gw-view-column"
                onDragStart={(e) => {
                  setDrag(id);
                  e.dataTransfer.effectAllowed = "move";
                  e.dataTransfer.setData("text/plain", id);
                }}
                onDragOver={(e) => {
                  if (!drag || drag === id) return;
                  e.preventDefault();
                  setOver(id);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (drag && drag !== id) view.move(drag, id);
                  setDrag(null);
                  setOver(null);
                }}
                onDragEnd={() => {
                  setDrag(null);
                  setOver(null);
                }}
                onKeyDown={(e) => {
                  if (!e.altKey || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
                  e.preventDefault();
                  view.move(id, e.key === "ArrowUp" ? -1 : 1);
                }}
              >
                <Handle className="gw-icon gw-drag-handle" aria-hidden="true" />
                <label className="gw-view-column-label">
                  <Checkbox
                    checked={shown}
                    onChange={(e) => view.toggle(id, e.target.checked)}
                    aria-label={l.showColumn(c.header)}
                  />
                  <span className="gw-truncate">{c.header}</span>
                </label>
                <Button
                  variant="ghost"
                  className="gw-icon-button"
                  aria-label={l.moveUp(c.header)}
                  disabled={i === 0}
                  onClick={() => view.move(id, -1)}
                >
                  <Up className="gw-icon" aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  className="gw-icon-button"
                  aria-label={l.moveDown(c.header)}
                  disabled={i === order.length - 1}
                  onClick={() => view.move(id, 1)}
                >
                  <Down className="gw-icon" aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  className="gw-icon-button"
                  aria-pressed={pinned}
                  aria-label={pinned ? l.unpinColumn(c.header) : l.pinColumn(c.header)}
                  data-active={pinned || undefined}
                  onClick={() => view.togglePin(id)}
                >
                  {pinned ? (
                    <PinIcon className="gw-icon" aria-hidden="true" />
                  ) : (
                    <UnpinIcon className="gw-icon" aria-hidden="true" />
                  )}
                </Button>
              </li>
            );
          })}
        </ul>
        <hr className="gw-menu-separator" />
        <div className="gw-view-row">
          <span id={ids.density} className="gw-view-row-label">
            {l.density}
          </span>
          <div role="radiogroup" aria-labelledby={ids.density} className="gw-segmented">
            {densities.map(([value, text]) => (
              <label
                key={value}
                className="gw-segment"
                data-checked={view.state.density === value || undefined}
              >
                <input
                  type="radio"
                  name={ids.density}
                  value={value}
                  checked={view.state.density === value}
                  onChange={() => view.setDensity(value)}
                />
                {text}
              </label>
            ))}
          </div>
        </div>
        {savedViews && (
          <>
            <hr className="gw-menu-separator" />
            <p className="gw-menu-label">{l.savedViews}</p>
            {view.views.length > 0 && (
              <ul className="gw-saved-views">
                {view.views.map((v) => (
                  <li key={v} className="gw-saved-view" data-active={view.activeView === v || undefined}>
                    <Button
                      variant="ghost"
                      className="gw-saved-view-apply"
                      aria-pressed={view.activeView === v}
                      onClick={() => view.applyView(v)}
                    >
                      <span className="gw-truncate">{v}</span>
                      {view.activeView === v && view.activeViewModified && (
                        <span className="gw-hint">{l.modified}</span>
                      )}
                    </Button>
                    <Button
                      variant="ghost"
                      className="gw-icon-button"
                      aria-label={l.deleteView(v)}
                      onClick={() => view.deleteView(v)}
                    >
                      <Remove className="gw-icon" aria-hidden="true" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            <form className="gw-save-view" onSubmit={save}>
              <label htmlFor={ids.name} className="gw-sr-only">
                {l.viewName}
              </label>
              <input
                id={ids.name}
                className="gw-input"
                placeholder={l.saveViewAs}
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={60}
              />
              <Button type="submit" disabled={!name.trim()}>
                {l.save}
              </Button>
            </form>
          </>
        )}
      </Dialog>
    </>
  );
}
