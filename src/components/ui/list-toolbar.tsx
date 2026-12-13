"use client";
import { useSyncExternalStore, useState, type ReactNode } from "react";
import { Panel } from "./panel";
import { Notice } from "./notice";
import styles from "./ui.module.css";
const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;
/** Native GET is authoritative; enhancement only submits existing select filters. */
export function ListToolbar({
  children,
  loadingLabel,
  role,
}: {
  children: ReactNode;
  loadingLabel: string;
  role?: "search";
}) {
  const enhanced = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
  const [pending, setPending] = useState(false);
  return (
    <Panel>
      <form
        method="get"
        role={role}
        className={styles.filters}
        data-enhanced={enhanced}
        aria-busy={pending}
        onChange={(event) => {
          if (event.target instanceof HTMLSelectElement) event.currentTarget.requestSubmit();
        }}
        onSubmit={() => setPending(true)}
      >
        {children}
      </form>
      {pending ? <Notice>{loadingLabel}</Notice> : null}
    </Panel>
  );
}
