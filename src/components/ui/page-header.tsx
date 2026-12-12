import {
  PageHeaderActionsSlot,
  PageHeaderNavigationSlot,
  PageHeaderContextSlot,
} from "./page-header-slots";
import type { ReactNode } from "react";
import styles from "./ui.module.css";
export function PageHeader({
  id,
  context,
  title,
  description,
  actions,
  display = false,
  badge,
}: {
  badge?: ReactNode;
  display?: boolean;
  id?: string;
  context: ReactNode;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <>
      <header className={styles.header}>
        <div className={styles.headerText}>
          <p className={styles.context}>
            <PageHeaderContextSlot>{context}</PageHeaderContextSlot>
          </p>
          <h1
            id={id}
            tabIndex={id ? -1 : undefined}
            className={`${styles.title} ${display ? styles.displayTitle : ""}`}
          >
            {title}
            {badge ? <> {badge}</> : null}
          </h1>
          {description ? <p className={styles.description}>{description}</p> : null}
        </div>
        <PageHeaderActionsSlot>{actions}</PageHeaderActionsSlot>
      </header>
      <PageHeaderNavigationSlot />
    </>
  );
}
