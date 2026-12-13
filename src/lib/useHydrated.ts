import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

/**
 * False on the server and first client render, true after hydration.
 * Buttons bound to client handlers (not progressively-enhanced form actions) stay
 * disabled until then, so a click in the first seconds after page load is not
 * swallowed silently.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot);
}
