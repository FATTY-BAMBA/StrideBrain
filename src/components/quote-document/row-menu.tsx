"use client";
import { useRef, type ReactNode } from "react";
import styles from "./quote-document.module.css";
/** Native disclosure; Escape/action selection closes it and returns focus. */
export function RowMenu({
  label,
  children,
  trigger = "⋯",
}: {
  label: string;
  children: ReactNode;
  trigger?: string;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  function close() {
    if (!ref.current) return;
    const opener = ref.current.querySelector("summary");
    const table = ref.current.closest("table");
    const index = table ? [...table.querySelectorAll("summary")].indexOf(opener!) : -1;
    ref.current.open = false;
    opener?.focus();
    // Removing a row/section also removes its trigger. Return to the next surviving
    // menu (or the section's Add control) after React commits that explicit action.
    setTimeout(() => {
      if (!opener?.isConnected && table?.isConnected) {
        const menus = [...table.querySelectorAll<HTMLElement>("summary")];
        (menus[index] ?? menus.at(-1) ?? table.querySelector<HTMLElement>("button"))?.focus();
      }
    }, 0);
  }
  return (
    <details
      ref={ref}
      className={styles.rowMenu}
      onKeyDown={(event) => {
        if (event.key === "Escape" && ref.current?.open) {
          event.preventDefault();
          event.stopPropagation();
          close();
        }
      }}
    >
      <summary aria-label={label}>{trigger}</summary>
      <div
        className={styles.controls}
        onClick={(event) => {
          if ((event.target as HTMLElement).closest("button:not(:disabled)")) close();
        }}
      >
        {children}
      </div>
    </details>
  );
}
