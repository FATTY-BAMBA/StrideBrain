"use client";
import { useEffect, useRef, useState } from "react";
/** Guard user navigation only. Saving remains an explicit editor action. */
export function useLeaveGuard(dirty: boolean) {
  const [destination, setDestination] = useState<string | "back" | null>(null);
  const allowed = useRef(false);
  const sentinel = useRef(false);
  useEffect(() => {
    if (!dirty) {
      if (sentinel.current && !allowed.current) {
        sentinel.current = false;
        history.back();
      }
      return;
    }
    allowed.current = false;
    const url = location.href;
    if (!sentinel.current) {
      history.pushState({ ...history.state, quoteLeaveGuard: true }, "", url);
      sentinel.current = true;
    }
    const unload = (event: BeforeUnloadEvent) => {
      if (allowed.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    const click = (event: MouseEvent) => {
      if (
        allowed.current ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const a = (event.target as Element).closest<HTMLAnchorElement>("a[href]");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const target = new URL(a.href, location.href);
      if (target.pathname === location.pathname && target.search === location.search && target.hash)
        return;
      if (!["http:", "https:"].includes(target.protocol)) return;
      event.preventDefault();
      event.stopPropagation();
      setDestination(a.href);
    };
    const pop = (event: PopStateEvent) => {
      if (allowed.current) return;
      event.stopImmediatePropagation();
      history.pushState({ ...history.state, quoteLeaveGuard: true }, "", url);
      setDestination("back");
    };
    window.addEventListener("beforeunload", unload);
    window.addEventListener("popstate", pop, true);
    document.addEventListener("click", click, true);
    return () => {
      window.removeEventListener("beforeunload", unload);
      window.removeEventListener("popstate", pop, true);
      document.removeEventListener("click", click, true);
    };
  }, [dirty]);
  return {
    destination,
    cancel: () => setDestination(null),
    leave: () => {
      allowed.current = true;
      if (destination === "back") history.go(sentinel.current ? -2 : -1);
      else if (destination) location.assign(destination);
      setDestination(null);
    },
  };
}
