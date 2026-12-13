import type { HTMLAttributes } from "react";
import styles from "./ui.module.css";
export function Panel({
  children,
  as: Element = "div",
  className = "",
  padded = true,
  ...props
}: HTMLAttributes<HTMLElement> & { padded?: boolean; as?: "div" | "ul" }) {
  return (
    <Element
      {...props}
      className={`${styles.panel} ${padded ? styles.panelBody : ""} ${className}`}
    >
      {children}
    </Element>
  );
}
