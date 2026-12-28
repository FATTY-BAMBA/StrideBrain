"use client";

import type { Route } from "next";
import { Tabs } from "@/components/ui/tabs";
import { usePathname } from "next/navigation";

import type { Catalog } from "@/modules/localization/catalog";
import type { Locale } from "@/modules/localization/config";
import {
  projectNavigation,
  isProjectSurface,
  projectSurfaceHref,
  type ProjectSurfaceKey,
} from "@/modules/navigation/project-navigation";

type ProjectLocalNavProps = {
  comparisonEnabled?: boolean;
  jobNoun?: string;
  locale: Locale;
  projectKey: string;
  labels: Pick<Catalog, `nav.${ProjectSurfaceKey}`>;
};

export function ProjectLocalNav({
  locale,
  projectKey,
  labels,
  comparisonEnabled = true,
  jobNoun,
}: ProjectLocalNavProps) {
  const pathname = usePathname();

  return (
    <Tabs
      label={
        locale === "zh-TW"
          ? `${jobNoun ?? "專案"}工作區導覽`
          : `${jobNoun ?? "Project"} workspace navigation`
      }
      items={projectNavigation
        .filter((item) => comparisonEnabled || (item.key !== "compare" && item.key !== "actions"))
        .map((item) => {
          const href = projectSurfaceHref(locale, projectKey, item);
          return {
            href: href as Route,
            label: labels[item.labelKey as keyof typeof labels],
            active: isProjectSurface(pathname, item.key, href),
          };
        })}
    />
  );
}
