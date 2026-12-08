import { errorText } from "@kuameh/gridworks-core";
import type { ReactNode } from "react";
import { cx, type Icons, useSettings } from "./context";
import type { Labels } from "./labels";
import { Button } from "./primitives";

/**
 * "38 of 214 people · Reset" when filtered, "214 people" when not. Polite live region: screen
 * readers hear the new count after a filter changes.
 */
export function ResultCount({
  shown,
  total,
  noun,
  onReset,
  labels,
  className,
}: {
  /** Rows matching the filters. */
  shown: number | undefined;
  /** Rows before filtering. Omit when unknown. */
  total?: number;
  noun: [string, string];
  onReset?: () => void;
  labels?: Partial<Labels>;
  className?: string;
}) {
  const { labels: l } = useSettings(labels);
  if (shown === undefined) return null;
  const filtered = total !== undefined && total !== shown;
  return (
    <span className={cx("gw-result-count", className)} data-part="result-count" aria-live="polite">
      {l.resultCount(shown, total, noun)}
      {onReset && filtered && (
        <Button variant="link" onClick={onReset}>
          {l.reset}
        </Button>
      )}
    </span>
  );
}

/**
 * "Select all 214 people" / "Only this page": after someone ticks every row on a page, offers every
 * row matching the filters, across pages. When `all` is on, act on the filters, not on ids.
 */
export function SelectAllMatching({
  all,
  total,
  pageCount,
  onAll,
  noun,
  labels,
  className,
}: {
  all: boolean;
  /** Rows matching the filters. */
  total: number;
  /** Rows on this page. */
  pageCount: number;
  onAll: (all: boolean) => void;
  noun: [string, string];
  labels?: Partial<Labels>;
  className?: string;
}) {
  const { labels: l } = useSettings(labels);
  if (total <= pageCount && !all) return null;
  return (
    <Button
      variant="link"
      className={cx("gw-select-all-matching", className)}
      onClick={() => onAll(!all)}
      aria-pressed={all}
    >
      {all ? l.onlyThisPage : l.selectAllMatching(total, noun)}
    </Button>
  );
}

/**
 * An error in plain words: the message, then each detail on its own line (which column, which
 * limit), and a retry button when there is something to retry.
 */
export function ErrorState({
  error,
  title,
  onRetry,
  labels,
  icons,
  className,
}: {
  error: unknown;
  title?: ReactNode;
  onRetry?: () => void;
  labels?: Partial<Labels>;
  icons?: Partial<Icons>;
  className?: string;
}) {
  const { labels: l, icons: i } = useSettings(labels, icons);
  const { message, details } = errorText(error);
  const Icon = i.error;
  return (
    <div role="alert" className={cx("gw-error", className)} data-part="error">
      <Icon className="gw-icon gw-error-icon" aria-hidden="true" />
      <div className="gw-error-text">
        <p className="gw-error-title">{title ?? l.errorTitle}</p>
        <p className="gw-error-message">{message}</p>
        {details.length > 0 && (
          <ul className="gw-error-details" data-part="error-details">
            {details.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        )}
        {onRetry && (
          <Button onClick={onRetry} className="gw-error-retry">
            {l.retry}
          </Button>
        )}
      </div>
    </div>
  );
}

/** Pager: first, previous, "1–25 of 214", next, last, and rows per page (unless `pageSizes` is false). */
export function TablePagination({
  pageIndex,
  pageSize,
  total,
  pageSizes = [25, 50, 100],
  onChange,
  labels,
  icons,
  className,
}: {
  pageIndex: number;
  pageSize: number;
  total: number;
  /** The rows-per-page choices. Default [25, 50, 100]; false leaves the select out. */
  pageSizes?: readonly number[] | false;
  onChange: (next: { pageIndex: number; pageSize: number }) => void;
  labels?: Partial<Labels>;
  icons?: Partial<Icons>;
  className?: string;
}) {
  const { labels: l, icons: i } = useSettings(labels, icons);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : pageIndex * pageSize + 1;
  const to = Math.min(total, (pageIndex + 1) * pageSize);
  const go = (p: number) => onChange({ pageIndex: Math.max(0, Math.min(pageCount - 1, p)), pageSize });
  const Prev = i.chevronPrevious;
  const Next = i.chevronNext;
  const First = i.pageFirst;
  const Last = i.pageLast;
  const sizes =
    pageSizes && (pageSizes.includes(pageSize) ? pageSizes : [...pageSizes, pageSize].sort((a, b) => a - b));
  return (
    <nav aria-label={l.pagination} className={cx("gw-pagination", className)} data-part="pagination">
      {sizes && (
        <label className="gw-page-size">
          <span>{l.rowsPerPage}</span>
          <select
            className="gw-select"
            value={pageSize}
            onChange={(e) => onChange({ pageIndex: 0, pageSize: Number(e.target.value) })}
          >
            {sizes.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
      )}
      <span className="gw-page-range" aria-live="polite">
        {l.rangeOf(from, to, total)}
      </span>
      <span className="gw-page-buttons">
        <Button
          variant="ghost"
          className="gw-icon-button"
          aria-label={l.firstPage}
          disabled={pageIndex === 0}
          onClick={() => go(0)}
        >
          <First className="gw-icon gw-flip" aria-hidden="true" />
        </Button>
        <Button
          variant="ghost"
          className="gw-icon-button"
          aria-label={l.previousPage}
          disabled={pageIndex === 0}
          onClick={() => go(pageIndex - 1)}
        >
          <Prev className="gw-icon gw-flip" aria-hidden="true" />
        </Button>
        <span className="gw-page-of">{l.pageOf(pageIndex + 1, pageCount)}</span>
        <Button
          variant="ghost"
          className="gw-icon-button"
          aria-label={l.nextPage}
          disabled={pageIndex >= pageCount - 1}
          onClick={() => go(pageIndex + 1)}
        >
          <Next className="gw-icon gw-flip" aria-hidden="true" />
        </Button>
        <Button
          variant="ghost"
          className="gw-icon-button"
          aria-label={l.lastPage}
          disabled={pageIndex >= pageCount - 1}
          onClick={() => go(pageCount - 1)}
        >
          <Last className="gw-icon gw-flip" aria-hidden="true" />
        </Button>
      </span>
    </nav>
  );
}
