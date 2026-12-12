import { companyWords } from "@/modules/localization/company-copy";
import { homeDeskCopy } from "@/modules/localization/home-desk";
import Link from "next/link";
import type { Route } from "next";
import { templateStageGroups, type StageGroupKey } from "@/modules/projects/domain/stage-groups";
import type { Locale } from "@/modules/localization/config";
import type { HomeDesk } from "@/modules/home-desk/application/get-home-desk";
import styles from "./home-desk.module.css";

export function StageCounts({
  locale,
  counts,
  active,
  variant,
  catalog,
}: {
  catalog?: HomeDesk["catalog"];
  variant?: "strip";
  locale: Locale;
  counts: HomeDesk["stageCounts"];
  active?: StageGroupKey | undefined;
}) {
  const words = companyWords(catalog);
  const copy = words(homeDeskCopy, locale);
  return (
    <nav
      className={`${styles.stages} ${variant === "strip" ? styles.strip : ""}`}
      aria-label={copy.stageNavigation}
    >
      {templateStageGroups(catalog).map((group) => (
        <Link
          key={group.key}
          href={`/${locale}/projects?group=${group.key}` as Route}
          aria-current={active === group.key ? "page" : undefined}
        >
          <span>{group[locale]}</span>
          <strong>{counts.find((item) => item.key === group.key)?.count ?? 0}</strong>
        </Link>
      ))}
    </nav>
  );
}
