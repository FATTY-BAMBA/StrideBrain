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
  besideTitle,
  detail,
}: {
  actionRow?: boolean;
  badge?: ReactNode;
  besideTitle?: ReactNode;
  detail?: ReactNode;
  display?: boolean;
  id?: string;
  context: ReactNode;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  const heading = (
    <PageHeaderTitle id={id} className={`${styles.title} ${display ? styles.displayTitle : ""}`}>
      {title}
      {badge ? <> {badge}</> : null}
    </PageHeaderTitle>
  );
  return (
    <>
      <PageHeaderFrame>
        <div className={styles.headerText}>
          <PageHeaderContextSlot>{context}</PageHeaderContextSlot>
          {besideTitle ? (
            <div className={styles.titleRow}>
              {heading}
              {besideTitle}
            </div>
          ) : (
            heading
          )}
          {description ? <p className={styles.description}>{description}</p> : null}
          {detail}
        </div>
        <PageHeaderActionsSlot ownRow={actionRow}>{actions}</PageHeaderActionsSlot>
      </PageHeaderFrame>
    </>
  );
}
