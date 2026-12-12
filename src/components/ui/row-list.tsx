import { Panel } from "./panel";
import type { ReactNode } from "react";
import styles from "./ui.module.css";
export function RowList({ children, panel = false }: { children: ReactNode; panel?: boolean }) {
  return (
    <Panel as="ul" padded={false} className={`${styles.rowList} ${panel ? styles.rowPanel : ""}`}>
      {children}
    </Panel>
  );
}
export function RecordRow({
  name,
  children,
  action,
}: {
  name: ReactNode;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <li className={styles.recordRow}>
      <div className={styles.rowBody}>
        <strong>{name}</strong>
        {children}
      </div>
      {action ? <div className={styles.recordAction}>{action}</div> : null}
    </li>
  );
}
