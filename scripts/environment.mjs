// Switch which Supabase project the local site talks to, without editing values.
//
//   npm run env:status        which project .env.local points at, and any mistakes
//   npm run env:save test     keep a copy of .env.local as .env.test
//   npm run env:use test      copy .env.test over .env.local (same for live)
//
// .env.test and .env.live are ignored by git. Restart `npm run dev` after a switch.
import { existsSync, readFileSync, copyFileSync } from "node:fs";
import { describe } from "./lib/guard.mjs";

const projects = JSON.parse(readFileSync("supabase/projects.json", "utf8"));
const [command, name, flag] = process.argv.slice(2);
const current = ".env.local";
const file = (n) => `.env.${n}`;
const fail = (message) => {
  console.error(message);
  process.exit(1);
};
const read = (path) => (existsSync(path) ? readFileSync(path, "utf8") : null);

function show(path, label) {
  const text = read(path);
  if (text === null) return console.log(`${label}: missing`);
  const d = describe(text, projects);
  const where = d.ref ? `${d.name ?? "UNKNOWN project"} (${d.ref})` : "no valid project address";
  console.log(`${label}: ${where}`);
  if (d.urlProblem) console.log(`  problem: ${d.urlProblem}`);
  if (d.missing.length) console.log(`  missing: ${d.missing.join(", ")}`);
  return d;
}

if (!command || command === "status") {
  show(current, ".env.local");
  for (const n of Object.keys(projects)) if (existsSync(file(n))) show(file(n), file(n));
  process.exit(0);
}

if (!name || !projects[name]) fail(`Choose one of: ${Object.keys(projects).join(", ")}.`);

if (command === "save") {
  const text = read(current);
  if (text === null) fail(".env.local does not exist.");
  const d = describe(text, projects);
  if (d.name !== name)
    fail(`.env.local points at ${d.name ?? "an unknown project"}, not ${name}. Nothing saved.`);
  if (d.urlProblem || d.missing.length) fail("Fix the problems shown by env:status first. Nothing saved.");
  if (existsSync(file(name)) && flag !== "--force") fail(`${file(name)} already exists. Use --force to replace it.`);
  copyFileSync(current, file(name));
  console.log(`Saved ${file(name)}.`);
} else if (command === "use") {
  const text = read(file(name));
  if (text === null) fail(`${file(name)} does not exist. Make it with: npm run env:save ${name} (while .env.local points at ${name}).`);
  const d = describe(text, projects);
  if (d.name !== name) fail(`${file(name)} points at ${d.name ?? "an unknown project"}, not ${name}. Not switching.`);
  if (d.urlProblem || d.missing.length) fail(`${file(name)} has problems: ${d.urlProblem ?? ""} ${d.missing.join(", ")}`);
  const now = read(current);
  const saved = Object.keys(projects).some((n) => read(file(n)) === now);
  if (now !== null && !saved && flag !== "--force")
    fail(".env.local has changes that are not saved in any .env.<name> file. Save them first (env:save) or use --force.");
  copyFileSync(file(name), current);
  console.log(`.env.local now points at ${name}. Restart npm run dev.`);
  if (name === "live") console.log("WARNING: the local site now reads and writes the LIVE database.");
} else {
  fail("Commands: status, save <name>, use <name>.");
}
