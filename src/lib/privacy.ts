/** Validate the action independently of the wedding selected in the browser. */
export const confirmations = {
  wedding: "SLETT BRYLLUP",
  account: "SLETT KONTO",
} as const;

export function privacyAction(
  input: Record<string, unknown> | null,
  userId: string,
) {
  if (!input || input.account !== userId || !userId) return null;
  const { action, password, confirmation, revision } = input;
  if (action === "export") return { action } as const;
  if (
    (action !== "wedding" && action !== "account") ||
    confirmation !== confirmations[action] ||
    typeof password !== "string" ||
    !password ||
    password.length > 1024
  )
    return null;
  if (action === "account") return { action, password } as const;
  if (
    typeof revision !== "number" ||
    !Number.isSafeInteger(revision) ||
    revision < 0
  )
    return null;
  return { action, password, revision } as const;
}

export function ownedPhotos(paths: unknown, id: string): paths is string[] {
  return (
    !!id &&
    Array.isArray(paths) &&
    paths.every(
      (path) =>
        typeof path === "string" &&
        path.split("/")[0] === id &&
        /^[a-f0-9-]+\/(pending|shared)\/[a-f0-9-]+\.jpg$/i.test(path),
    )
  );
}
