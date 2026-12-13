import { Panel } from "./panel";
import type { ReactNode } from "react";
import styles from "./ui.module.css";
export function Table({
  caption,
  headings,
  children,
  stacked = false,
}: {
  caption: string;
  headings: readonly { label: string; numeric?: boolean; action?: boolean; hidden?: boolean }[];
  stacked?: boolean;
  children: ReactNode;
}) {
  return (
    <Panel
      padded={false}
      className={`${styles.scroll} ${stacked ? styles.stacked : ""}`}
      role="region"
      aria-label={caption}
      tabIndex={stacked ? undefined : 0}
    >
      <table className={styles.table} role={stacked ? "table" : undefined}>
        <caption className={styles.srOnly}>{caption}</caption>
        <thead role={stacked ? "rowgroup" : undefined}>
          <tr role={stacked ? "row" : undefined}>
            {headings.map(({ label, numeric, action, hidden }) => (
              <th
                key={label}
                scope="col"
                role={stacked ? "columnheader" : undefined}
                className={numeric ? styles.numeric : action ? styles.rowAction : undefined}
              >
                {hidden ? <span className={styles.srOnly}>{label}</span> : label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role={stacked ? "rowgroup" : undefined}>{children}</tbody>
      </table>
    </Panel>
  );
}
export function NameCell({ children }: { children: ReactNode }) {
  return (
    <th scope="row" className={styles.nameCell}>
      {children}
    </th>
  );
}
export function NumericCell({ children }: { children: ReactNode }) {
  return <td className={styles.numeric}>{children}</td>;
}
