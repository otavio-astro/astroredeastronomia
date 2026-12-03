type DatabaseError = { code?: string; message?: string };

/** Keeps database details on the server while optionally accepting duplicate actions. */
export function safeInteractionError(error: DatabaseError, fallback: string, ignoreDuplicate = false): Error | null {
  if (ignoreDuplicate && error.code === "23505") return null;
  return new Error(fallback);
}
