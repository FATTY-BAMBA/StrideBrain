"use client";
import { useId, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCompanyWords } from "@/components/localization/company-copy-provider";
import { Dialog } from "@/components/ui/dialog";
import { projectListCopy } from "@/modules/localization/project-list";
import type { Locale } from "@/modules/localization/config";
import type { EditableProjectStage } from "@/modules/projects/domain/job-input";
import type { TradeTemplate } from "@/modules/trade-templates/domain/template";
import { ProjectStageForm } from "./project-stage-form";
import styles from "./project-list.module.css";

export function RecordContext({
  locale,
  parentLabel,
  businessKey,
}: {
  locale: Locale;
  parentLabel: string;
  businessKey: string;
}) {
  const path = `/${locale}/projects/${encodeURIComponent(businessKey)}` as const;
  const ticket = usePathname() === path + "/ticket";
  return ticket ? (
    <Link href={path}>
      {parentLabel} · {businessKey}
    </Link>
  ) : (
    <>
      <Link href={`/${locale}/projects`}>{parentLabel}</Link> · {businessKey}
    </>
  );
}

export function StageControl({
  label,
  template,
  ...props
}: {
  label: string;
  template: TradeTemplate;
  locale: Locale;
  name: string;
  businessKey: string;
  stage: EditableProjectStage;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const copy = useCompanyWords()(projectListCopy, props.locale);
  const close = () => setOpen(false);
  return (
    <>
      <button
        type="button"
        className={styles.stageTrigger}
        aria-label={copy.change.replace("{stage}", () => label)}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        {label}
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {open && (
        <Dialog
          labelledBy={id}
          resolveInitialFocus={(panel) => panel.querySelector("select")}
          onClose={close}
        >
          <h2 id={id}>{copy.stage}</h2>
          <ProjectStageForm
            {...props}
            firmLists={{ tradeTemplate: template }}
            onCancel={close}
            onSaved={close}
          />
        </Dialog>
      )}
    </>
  );
}
