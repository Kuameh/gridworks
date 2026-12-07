import type { ReactNode } from "react";

export function Page({ title, lead, children }: { title: string; lead: ReactNode; children: ReactNode }) {
  return (
    <article className="doc-page">
      <header className="doc-page-header">
        <h1>{title}</h1>
        <p className="doc-lead">{lead}</p>
      </header>
      {children}
    </article>
  );
}

export function Section({ id, title, children }: { id?: string; title: string; children: ReactNode }) {
  return (
    <section className="doc-section" id={id}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

export function Code({ children, label }: { children: string; label?: string }) {
  return (
    <figure className="doc-code">
      {label && <figcaption>{label}</figcaption>}
      <pre>
        <code>{children.trim()}</code>
      </pre>
    </figure>
  );
}

/** A live example: the component, with the controls that change it above. */
export function Demo({
  children,
  toolbar,
  note,
}: {
  children: ReactNode;
  toolbar?: ReactNode;
  note?: ReactNode;
}) {
  return (
    <div className="doc-demo">
      {toolbar && <div className="doc-toolbar">{toolbar}</div>}
      {children}
      {note && <p className="doc-note">{note}</p>}
    </div>
  );
}

export function Search({
  value,
  onChange,
  label = "Search",
}: {
  value: string;
  onChange: (v: string) => void;
  label?: string;
}) {
  return (
    <input
      className="gw-input doc-search"
      type="search"
      placeholder={label}
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

export function Select<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (v: T) => void;
}) {
  return (
    <label className="doc-select">
      <span>{label}</span>
      <select className="gw-select" value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map(([v, text]) => (
          <option key={v} value={v}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="doc-toggle">
      <input
        type="checkbox"
        className="gw-checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      {label}
    </label>
  );
}

export function Status({ value }: { value: string }) {
  return (
    <span className="doc-status" data-status={value.toLowerCase()}>
      {value}
    </span>
  );
}

export function PropsTable({ rows }: { rows: [name: string, type: string, description: string][] }) {
  return (
    <div className="doc-table-wrap">
      <table className="doc-props">
        <thead>
          <tr>
            <th scope="col">Name</th>
            <th scope="col">Type</th>
            <th scope="col">What it does</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, type, description]) => (
            <tr key={name}>
              <td>
                <code>{name}</code>
              </td>
              <td>
                <code>{type}</code>
              </td>
              <td>{description}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
