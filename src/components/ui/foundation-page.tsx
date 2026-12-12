import type { ReactNode } from "react";
import { PageHeader } from "./page-header";
import styles from "./ui.module.css";

type FoundationPageProps = {
  eyebrow: ReactNode;
  wide?: boolean;
  title: string;
  description: string;
  children?: ReactNode;
  actions?: ReactNode;
};

export function FoundationPage({
  eyebrow,
  title,
  description,
  children,
  actions,
  wide = false,
}: FoundationPageProps) {
  return (
    <div className={`${styles.page} ${wide ? styles.listPage : ""}`}>
      <PageHeader context={eyebrow} title={title} description={description} actions={actions} />
      {children}
    </div>
  );
}
