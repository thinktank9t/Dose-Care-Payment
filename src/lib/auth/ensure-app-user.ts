import "server-only";

type AuthUser = {
  id: string;
  email?: string | null;
  user_metadata?: Record<string, unknown> | null;
};

function sessionFromUser(user: AuthUser) {
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const name =
    (typeof meta.full_name === "string" && meta.full_name) ||
    (typeof meta.name === "string" && meta.name) ||
    user.email?.split("@")[0] ||
    "";
  return {
    authId: user.id,
    email: user.email ?? null,
    name,
    avatarUrl:
      (typeof meta.avatar_url === "string" && meta.avatar_url) ||
      (typeof meta.picture === "string" && meta.picture) ||
      null,
  };
}

/** Ensure `public.users` has a row as soon as Google sign-in completes. */
export async function ensureAppUser(user: AuthUser) {
  try {
    const { getRepo } = await import("@/lib/data/repo");
    const repo = await getRepo();
    const session = sessionFromUser(user);
    const existing = await repo.getUserByAuthId(session.authId);
    if (!existing) {
      await repo.createUser({
        authId: session.authId,
        name: session.name,
        email: session.email,
        avatarUrl: session.avatarUrl,
      });
    }
  } catch {
    // Non-fatal: getCurrentUser() will create the row on the next protected page.
  }
}
