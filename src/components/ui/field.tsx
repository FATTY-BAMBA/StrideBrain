import type { ComponentPropsWithoutRef } from "react";
import styles from "./ui.module.css";
export function optionalLabel(label: string, locale: "en" | "zh-TW", optional = false) {
  return optional ? `${label}${locale === "zh-TW" ? "（選填）" : " (optional)"}` : label;
}
type Base = {
  id: string;
  label: string;
  hideLabel?: boolean;
  hint?: string;
  error?: string;
  optional?: boolean;
  locale?: "en" | "zh-TW";
};
type FieldProps = Base &
  (
    | ({ as?: "input" } & Omit<ComponentPropsWithoutRef<"input">, "id">)
    | ({ as: "textarea" } & Omit<ComponentPropsWithoutRef<"textarea">, "id">)
    | ({ as: "select" } & Omit<ComponentPropsWithoutRef<"select">, "id">)
  );
export function Field(props: FieldProps) {
  const {
    id,
    label,
    hideLabel = false,
    hint,
    error,
    optional = false,
    locale = "zh-TW",
    ...controlProps
  } = props;
  const describedBy =
    [props["aria-describedby"], hint ? `${id}-hint` : null, error ? `${id}-error` : null]
      .filter(Boolean)
      .join(" ") || undefined;
  const common = {
    id,
    className: styles.input,
    "aria-describedby": describedBy,
    "aria-invalid": error ? true : props["aria-invalid"],
  };
  let control;
  if (controlProps.as === "select") {
    const { as, ...rest } = controlProps;
    void as;
    control = <select {...rest} {...common} />;
  } else if (controlProps.as === "textarea") {
    const { as, ...rest } = controlProps;
    void as;
    control = <textarea {...rest} {...common} />;
  } else {
    const { as, ...rest } = controlProps;
    void as;
    control = <input {...rest} {...common} />;
  }
  return (
    <div className={styles.field}>
      <label className={hideLabel ? styles.srOnly : undefined} htmlFor={id}>
        {optionalLabel(label, locale, optional)}
      </label>
      {control}
      {hint ? (
        <p id={`${id}-hint`} className={styles.hint}>
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
