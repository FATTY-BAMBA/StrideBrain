"use client";
import { useState, type ReactNode } from "react";
import { Panel } from "./panel";
import { Notice } from "./notice";
import styles from "./ui.module.css";
/** Native GET navigation remains usable without JS; JS only announces the pending request. */
export function FilterForm({
  children,
  loadingLabel,
  role,
}: {
  children: ReactNode;
  loadingLabel: string;
  role?: "search";
}) {
  const [pending, setPending] = useState(false);
  return (
    <Panel>
      <form
        className={styles.filters}
        method="get"
        role={role}
        aria-busy={pending}
        onSubmit={() => setPending(true)}
      >
        {children}
      </form>
      {pending ? <Notice>{loadingLabel}</Notice> : null}
    </Panel>
  );
}
