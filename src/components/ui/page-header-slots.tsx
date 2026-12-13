"use client";
import { createContext, useContext, type ReactNode } from "react";
import styles from "./ui.module.css";
const TabBody = createContext(false);
/** Tab bodies keep their own actions, but the layout owns the single record h1 and tabs. */
export function TabHeaderProvider({ children }: { children: ReactNode }) {
  return <TabBody value={true}>{children}</TabBody>;
}
export function PageHeaderFrame({ children }: { children: ReactNode }) {
  const tab = useContext(TabBody);
  return <header className={`${styles.header} ${tab ? styles.tabHeader : ""}`}>{children}</header>;
}
export function PageHeaderTitle({
  children,
  id,
  className,
}: {
  children: ReactNode;
  id?: string | undefined;
  className: string;
}) {
  const Tag = useContext(TabBody) ? "h2" : "h1";
  return (
    <Tag id={id} tabIndex={id ? -1 : undefined} className={className}>
      {children}
    </Tag>
  );
}
export function PageHeaderActionsSlot({
  children,
  ownRow = false,
}: {
  children: ReactNode;
  ownRow?: boolean;
}) {
  return (
    <div className={`${styles.actions} ${ownRow ? styles.jobHeaderActions : ""}`}>{children}</div>
  );
}
export function PageHeaderContextSlot({ children }: { children: ReactNode }) {
  return useContext(TabBody) ? null : <p className={styles.context}>{children}</p>;
}
