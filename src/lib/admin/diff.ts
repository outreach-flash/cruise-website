/** JSON with object keys sorted, so two values that differ only in key order compare equal. */
function stable(value: unknown): string {
  return JSON.stringify(value, (_k, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)))
      : v,
  );
}

/** Which of `keys` hold a different value in `after` than in `before`. */
export function changedKeys(before: object, after: object, keys: string[]): string[] {
  const a = before as Record<string, unknown>;
  const b = after as Record<string, unknown>;
  return keys.filter((k) => stable(a[k]) !== stable(b[k]));
}
