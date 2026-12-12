"use client";
import { createContext, useContext, type ReactNode } from "react";
import styles from "./ui.module.css";
type Slots = { action: ReactNode; navigation: ReactNode; context: ReactNode };
const HeaderSlots = createContext<Slots | null>(null);
/** Server-rendered layout slots, consumed without turning the page read model into client props. */
export function PageHeaderSlotsProvider({ children, ...slots }: Slots & { children: ReactNode }) {
  return <HeaderSlots value={slots}>{children}</HeaderSlots>;
}
export function PageHeaderActionsSlot({ children }: { children: ReactNode }) {
  const slots = useContext(HeaderSlots);
  return (
    <div className={`${styles.actions} ${slots ? styles.jobHeaderActions : ""}`}>
      {slots?.action}
      {children}
    </div>
  );
}
export function PageHeaderNavigationSlot() {
  return useContext(HeaderSlots)?.navigation;
}
export function PageHeaderContextSlot({ children }: { children: ReactNode }) {
  return useContext(HeaderSlots)?.context ?? children;
}
