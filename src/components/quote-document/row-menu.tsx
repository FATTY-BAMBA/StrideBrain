"use client";
import { useEffect, useRef, type ReactNode } from "react";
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
  const panel = useRef<HTMLDivElement>(null);
  function position() {
    if (!ref.current?.open || !panel.current) return;
    const anchor = ref.current.querySelector("summary")!.getBoundingClientRect();
    const box = panel.current.getBoundingClientRect();
    panel.current.style.left = `${Math.max(8, Math.min(anchor.right - box.width, innerWidth - box.width - 8))}px`;
    panel.current.style.top = `${anchor.bottom + box.height + 8 <= innerHeight ? anchor.bottom + 4 : Math.max(8, anchor.top - box.height - 4)}px`;
  }
  useEffect(() => {
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    return () => {
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
    };
  }, []);
  function close() {
    if (!ref.current) return;
    const opener = ref.current.querySelector("summary");
    const table = ref.current.closest("table");
    const index = table ? [...table.querySelectorAll("summary")].indexOf(opener!) : -1;
    panel.current?.hidePopover?.();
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
      onToggle={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.currentTarget.open) {
          panel.current?.showPopover?.();
          position();
        } else panel.current?.hidePopover?.();
      }}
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
        ref={panel}
        popover="auto"
        className={`${styles.controls} ${styles.menuPanel}`}
        onToggle={(event) => {
          if ((event.nativeEvent as ToggleEvent).newState === "closed" && ref.current)
            ref.current.open = false;
        }}
        onClick={(event) => {
          if ((event.target as HTMLElement).closest("button:not(:disabled)")) close();
        }}
      >
        {children}
      </div>
    </details>
  );
}
