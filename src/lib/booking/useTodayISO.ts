"use client";

import { useSyncExternalStore } from "react";
import { todayISO } from "./format";

const noopSubscribe = () => () => {};

/**
 * Today's date (YYYY-MM-DD) read only in the browser. Prerendered HTML gets "",
 * so pages stay static and Next.js never sees `new Date()` during prerender.
 */
export function useTodayISO(): string {
  return useSyncExternalStore(noopSubscribe, () => todayISO(), () => "");
}
