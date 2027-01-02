// Texts missing from a language are taken from English, so a half-translated
// language shows English where it has nothing rather than a broken key.
export type Tree = { [key: string]: string | Tree };

export function withFallback(fallback: Tree, own: Tree): Tree {
  const result: Tree = { ...fallback };
  for (const [key, value] of Object.entries(own)) {
    const base = result[key];
    result[key] =
      typeof value === "object" && typeof base === "object"
        ? withFallback(base, value)
        : value;
  }
  return result;
}

// Every key path in a tree, e.g. "Calendar.title". Used to check that the
// languages stay in step.
export function keyPaths(tree: Tree, prefix = ""): string[] {
  return Object.entries(tree).flatMap(([key, value]) =>
    typeof value === "object" ? keyPaths(value, prefix + key + ".") : [prefix + key],
  );
}
