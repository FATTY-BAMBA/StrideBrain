import {
  PageHeaderActionsSlot,
  PageHeaderFrame,
  PageHeaderTitle,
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
  actionRow = false,
  badge,
}: {
  actionRow?: boolean;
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
      <PageHeaderFrame>
        <div className={styles.headerText}>
          <PageHeaderContextSlot>{context}</PageHeaderContextSlot>
          <PageHeaderTitle
            id={id}
            className={`${styles.title} ${display ? styles.displayTitle : ""}`}
          >
            {title}
            {badge ? <> {badge}</> : null}
          </PageHeaderTitle>
          {description ? <p className={styles.description}>{description}</p> : null}
        </div>
        <PageHeaderActionsSlot ownRow={actionRow}>{actions}</PageHeaderActionsSlot>
      </PageHeaderFrame>
    </>
  );
}
