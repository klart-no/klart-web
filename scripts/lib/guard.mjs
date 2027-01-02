// Small, pure helpers shared by scripts/environment.mjs and scripts/database.mjs.
// They never print or return secret values: only project references (which are
// part of the public site address) and the names of missing variables.

export const REQUIRED = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
];

// Reads one KEY=value line from the text of an env file.
export function readValue(text, key) {
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const at = line.indexOf("=");
    if (at < 1 || line.slice(0, at).trim() !== key) continue;
    return line.slice(at + 1).trim().replace(/^(["'])(.*)\1$/, "$2");
  }
  return "";
}

// The project reference is the first part of <ref>.supabase.co.
export function refFromUrl(url) {
  const m = /^https:\/\/([a-z0-9]{20})\.supabase\.co\/?$/.exec(String(url).trim());
  return m ? m[1] : null;
}

// Returns a plain sentence when the address is wrong, or null when it is fine.
export function checkSupabaseUrl(url) {
  const value = String(url).trim();
  if (!value) return "NEXT_PUBLIC_SUPABASE_URL is empty.";
  if (!/^https:\/\//.test(value)) return "NEXT_PUBLIC_SUPABASE_URL must start with https://.";
  if (/\/(rest|auth|storage)\/v1/.test(value) || /supabase\.co\/.+/.test(value.replace(/\/$/, "")))
    return "NEXT_PUBLIC_SUPABASE_URL must be only https://<ref>.supabase.co, with nothing after it (no /rest/v1).";
  if (!refFromUrl(value)) return "NEXT_PUBLIC_SUPABASE_URL is not a <ref>.supabase.co address.";
  return null;
}

export function missingNames(text) {
  return REQUIRED.filter((key) => !readValue(text, key));
}

// Which named project (test, live, ...) a reference belongs to.
export function nameForRef(ref, projects) {
  return Object.keys(projects).find((name) => projects[name].ref === ref) ?? null;
}

export function describe(text, projects) {
  const url = readValue(text, "NEXT_PUBLIC_SUPABASE_URL");
  const ref = refFromUrl(url);
  return {
    ref,
    name: ref ? nameForRef(ref, projects) : null,
    urlProblem: checkSupabaseUrl(url),
    missing: missingNames(text),
  };
}
