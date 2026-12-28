"use client";
import { useCompanyWords } from "@/components/localization/company-copy-provider";

import type { TradeTemplate } from "@/modules/trade-templates/domain/template";

import { useActionState, useId, useState } from "react";
import { updateProjectStageAction } from "@/app/[locale]/projects/actions";
import type { Locale } from "@/modules/localization/config";
import { jobsCopy } from "@/modules/localization/jobs";
import { projectListCopy } from "@/modules/localization/project-list";
import {
  firstStageOfGroup,
  stageGroup,
  templateStageGroups,
  type StageGroupKey,
} from "@/modules/projects/domain/stage-groups";
import type { EditableProjectStage } from "@/modules/projects/domain/job-input";
import type { JobActionState } from "@/modules/projects/application/job-action-state";
import ui from "@/components/ui/ui.module.css";
import styles from "./project-list.module.css";
export function ProjectStageForm({
  locale,
  businessKey,
  name,
  stage,
  onCancel,
  onSaved,
  firmLists,
}: {
  firmLists?: { tradeTemplate?: TradeTemplate } | undefined;
  locale: Locale;
  businessKey: string;
  name: string;
  stage: EditableProjectStage;
  onCancel: () => void;
  onSaved: (group: Exclude<StageGroupKey, "closed">) => void;
}) {
  const words = useCompanyWords();
  const stageGroups = templateStageGroups(firmLists);
  const copy = words(projectListCopy, locale),
    errors = words(jobsCopy, locale),
    id = useId();
  const current = stageGroup(stage).key as Exclude<StageGroupKey, "closed">;
  const [selected, setSelected] = useState(current);
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const [state, action, pending] = useActionState(
    async (previous: JobActionState, form: FormData) => {
      try {
        const result = await updateProjectStageAction(previous, form);
        if (result.message === "updated") onSaved(selected);
        return result;
      } catch {
        return { message: "failed" as const };
      }
    },
    {} as JobActionState,
  );
  return (
    <form
      action={action}
      className={styles.panelForm}
      aria-busy={pending}
      aria-labelledby={id}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !pending) {
          event.preventDefault();
          onCancel();
        }
      }}
    >
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="businessKey" value={businessKey} />
      <input type="hidden" name="expectedStage" value={stage} />
      <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
      <label id={id} htmlFor={`${id}-select`}>
        {copy.changeTitle.replace("{name}", () => name)}
      </label>
      <div className={styles.panelControls}>
        <select
          id={`${id}-select`}
          name="stage"
          value={firstStageOfGroup[selected]}
          disabled={pending}
          onChange={(event) =>
            setSelected(
              stageGroup(event.target.value as EditableProjectStage).key as typeof selected,
            )
          }
        >
          {stageGroups
            .filter((group) => group.key !== "closed")
            .map((group) => (
              <option key={group.key} value={firstStageOfGroup[group.key]}>
                {group[locale]}
              </option>
            ))}
        </select>
        <button
          type="submit"
          className={`${ui.button} ${ui.secondary}`}
          disabled={pending || selected === current}
        >
          {pending ? copy.saving : copy.save}
        </button>
        <button type="button" className={ui.button} disabled={pending} onClick={onCancel}>
          {copy.cancel}
        </button>
      </div>
      <p className={styles.hint}>{copy.closeHint}</p>
      {state.detail && <p role="alert">{state.detail}</p>}
      {state.message && state.message !== "updated" ? (
        <p role="alert">{errors[state.message]}</p>
      ) : null}
    </form>
  );
}
