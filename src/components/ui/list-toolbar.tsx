"use client";
import { useSyncExternalStore, useState, useEffect, useRef, type ReactNode } from "react";
import { Panel } from "./panel";
import { Notice } from "./notice";
import styles from "./ui.module.css";
const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;
/** Native GET is authoritative; enhancement only submits existing select filters. */
export function ListToolbar({
  children,
  loadingLabel,
  role,
  search,
}: {
  children: ReactNode;
  loadingLabel: string;
  role?: "search";
  search?: { id: string; label: string; placeholder: string; value: string; maxLength: number };
}) {
  const enhanced = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
  const [pending, setPending] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    const form = formRef.current!;
    const restore = () => {
      const query = new URLSearchParams(window.location.search);
      for (const control of form.querySelectorAll<HTMLInputElement | HTMLSelectElement>(
        "input[name], select[name]",
      )) {
        control.value = query.get(control.name) ?? "";
      }
      setPending(false);
    };
    const omitEmpty = (event: FormDataEvent) => {
      for (const [key, value] of [...event.formData.entries()])
        if (value === "") event.formData.delete(key);
    };
    window.addEventListener("pageshow", restore);
    window.addEventListener("popstate", restore);
    form.addEventListener("formdata", omitEmpty);
    restore();
    return () => {
      window.removeEventListener("pageshow", restore);
      window.removeEventListener("popstate", restore);
      form.removeEventListener("formdata", omitEmpty);
    };
  }, []);
  return (
    <Panel>
      <form
        ref={formRef}
        method="get"
        role={role}
        className={styles.filters}
        data-enhanced={enhanced}
        aria-busy={pending}
        onChange={(event) => {
          if (event.target instanceof HTMLSelectElement) event.currentTarget.requestSubmit();
        }}
        onSubmit={() => setPending(true)}
      >
        {search && (
          <div className={styles.searchField}>
            <label className={styles.srOnly} htmlFor={search.id}>
              {search.label}
            </label>
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <circle cx="10" cy="10" r="7" />
              <path d="m15 15 6 6" />
            </svg>
            <input
              className={styles.input}
              id={search.id}
              type="search"
              name="search"
              placeholder={search.placeholder}
              defaultValue={search.value}
              maxLength={search.maxLength}
            />
          </div>
        )}
        {children}
      </form>
      {pending ? <Notice>{loadingLabel}</Notice> : null}
    </Panel>
  );
}
