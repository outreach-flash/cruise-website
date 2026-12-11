export const ROLES = ["owner", "editor"] as const;
export type Role = (typeof ROLES)[number];

/** True when applying `change` to `users` would leave no one with the owner role. */
export function wouldLeaveNoOwner(
  users: { id: string; role: string | null }[],
  change: { userId: string; role?: Role; remove?: boolean },
): boolean {
  const ownersAfter = users.filter((u) => {
    if (u.id !== change.userId) return u.role === "owner";
    if (change.remove) return false;
    return (change.role ?? u.role) === "owner";
  });
  return ownersAfter.length === 0;
}
