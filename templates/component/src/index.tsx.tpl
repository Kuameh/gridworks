/**
 * @kuameh/gridworks-__name__. Keep logic that doesn't need React in @kuameh/gridworks-core; style
 * with the --gw-* tokens inside :where() selectors; give every part a gw-* class and a data-part;
 * route every string through `labels` and every icon through `icons`.
 */
import { cx } from "@kuameh/gridworks-react";
import type { ReactNode } from "react";

export type __Name__Props = {
  /** The accessible name. */
  label: string;
  children?: ReactNode;
  className?: string;
};

export function __Name__({ label, children, className }: __Name__Props) {
  return (
    <section aria-label={label} className={cx("gw-__name__", className)} data-part="__name__">
      {children}
    </section>
  );
}
