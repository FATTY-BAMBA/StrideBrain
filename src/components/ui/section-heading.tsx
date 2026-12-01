import type { ReactNode } from "react";
import styles from "./ui.module.css";
export function SectionHeading({
  id,
  children,
  actions,
  rule = true,
}: {
  rule?: boolean;
  id?: string;
  children: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className={`${styles.sectionHeading} ${rule ? "" : styles.headingWithoutRule}`}>
      <h2 id={id}>{children}</h2>
      {actions}
    </div>
  );
}
