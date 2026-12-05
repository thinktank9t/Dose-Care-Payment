/** Result of writing an invite. `local` is the fake backend, which has no database. */
export type InviteWrite = "ok" | "local" | "denied" | "full" | "failed";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function newInviteCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(bytes, (value) => ALPHABET[value % ALPHABET.length]).join("");
}

/**
 * Maps the caregiver-slot trigger errors. "only one caregiver" is also
 * `42501`, so it has to be recognized before the Premium denial.
 */
/** Result of entering someone else's invite code. */
export type JoinWrite = "ok" | "bad" | "local" | "unavailable";

/** A real code whose owner is Free is distinct from a wrong or expired code. */
export type RemoveWrite = "ok" | "local" | "locked" | "failed";

/** The trial trigger refuses removal of an accepted caregiver. */
export function classifyRemoveError(message: string): Exclude<RemoveWrite, "ok" | "local"> {
  if (message.toLowerCase().includes("cannot be removed")) return "locked";
  return "failed";
}

export function classifyJoinError(message: string): Exclude<JoinWrite, "ok" | "local"> {
  if (message.toLowerCase().includes("not on a trial or premium")) return "unavailable";
  return "bad";
}

export function classifyInviteError(message: string, code?: string | null): Exclude<InviteWrite, "ok" | "local"> {
  const text = message.toLowerCase();
  if (text.includes("only one caregiver")) return "full";
  if (code === "42501" || text.includes("premium")) return "denied";
  return "failed";
}
