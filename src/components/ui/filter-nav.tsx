import Link from "next/link";
import type { Route } from "next";
import styles from "./filter-nav.module.css";
export function FilterNav({
  label,
  items,
}: {
  label: string;
  items: readonly {
    href: string;
    label: string;
    count: number;
    active: boolean;
    divider?: boolean;
  }[];
}) {
  return (
    <nav aria-label={label} className={styles.nav}>
      {items.map((item) => (
        <span key={item.href} className={item.divider ? styles.divided : undefined}>
          <Link
            href={item.href as Route}
            aria-current={item.active ? "page" : undefined}
            className={styles.link}
          >
            {item.label} <span>{item.count}</span>
          </Link>
        </span>
      ))}
    </nav>
  );
}
