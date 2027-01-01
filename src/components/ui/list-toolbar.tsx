"use client";
import { useSyncExternalStore, useState, useLayoutEffect, useRef, type ReactNode } from "react";
import { Panel } from "./panel";
import { Notice } from "./notice";
import styles from "./ui.module.css";
const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;
// Run as the server HTML is parsed, before the controls can receive input.
// Browser history can restore values without an input event. Capture only edits,
// on this form, with no user data interpolated into the script or HTML attributes.
const rememberEdits = `{
  const form = document.currentScript.closest("form");
  const remember = event => {
    if (event.target.form === form) event.target.earlyFilterValue = event.target.value;
  };
  window.addEventListener("input", remember, true);
  form.stopRemembering = () => window.removeEventListener("input", remember, true);
}`;
type FilterControl = (HTMLInputElement | HTMLSelectElement) & { earlyFilterValue?: string };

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
  const initialized = useRef(false);
  const submitted = useRef<string | undefined>(undefined);
  useLayoutEffect(() => {
    const form = formRef.current! as HTMLFormElement & { stopRemembering?: () => void };
    // An input can itself trigger hydration before its change event bubbles.
    // Capture before React, then handle either path exactly once.
    form.stopRemembering?.();
    delete form.stopRemembering;
    const submitChoice = (control: HTMLSelectElement) => {
      if (submitted.current === control.value) return;
      submitted.current = control.value;
      form.requestSubmit();
    };
    const restore = () => {
      const query = new URLSearchParams(window.location.search);
      submitted.current = undefined;
      let changed: HTMLSelectElement | undefined;
      for (const control of form.querySelectorAll<FilterControl>("input[name], select[name]")) {
        const address = query.get(control.name) ?? "";
        const value = control.earlyFilterValue ?? address;
        delete control.earlyFilterValue;
        if (control.value !== value) control.value = value;
        if (control instanceof HTMLSelectElement && value !== address) changed = control;
      }
      setPending(false);
      if (changed) submitChoice(changed);
    };
    const show = (event: PageTransitionEvent) => {
      if (event.persisted) restore();
    };
    const change = (event: Event) => {
      if (event.target instanceof HTMLSelectElement) submitChoice(event.target);
    };
    const omitEmpty = (event: FormDataEvent) => {
      for (const [key, value] of [...event.formData.entries()])
        if (value === "") event.formData.delete(key);
    };
    form.addEventListener("change", change);
    window.addEventListener("pageshow", show);
    window.addEventListener("popstate", restore);
    form.addEventListener("formdata", omitEmpty);
    if (!initialized.current) {
      initialized.current = true;
      restore();
    }
    return () => {
      form.removeEventListener("change", change);
      window.removeEventListener("pageshow", show);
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
        onSubmit={() => setPending(true)}
      >
        {!enhanced && <script>{rememberEdits}</script>}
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
