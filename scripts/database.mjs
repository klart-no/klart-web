// Migrations with the project checked first.
//
//   npm run db:test -- status|dry-run|push [--include-all]
//   npm run db:live -- status|dry-run|push [--include-all]
//
// The Supabase CLI sends migrations to whichever project is linked. This script
// links the project you name, checks the link, runs the command, and links back
// to the test project. A live push needs a dry run first and a typed "live".
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { createInterface } from "node:readline/promises";

const projects = JSON.parse(readFileSync("supabase/projects.json", "utf8"));
const [target, action, ...rest] = process.argv.slice(2);
class Refusal extends Error {}
const fail = (message) => {
  throw new Refusal(message);
};
const extra = rest.filter((a) => a === "--include-all");

const linked = () => {
  try {
    return readFileSync("supabase/.temp/project-ref", "utf8").trim();
  } catch {
    return "";
  }
};
const run = (args) =>
  spawnSync(`npx supabase ${args.join(" ")}`, { stdio: "inherit", shell: true }).status ?? 1;
const link = (name) => {
  const ref = projects[name].ref;
  if (!/^[a-z0-9]{20}$/.test(ref)) fail(`Bad project reference for ${name}.`);
  if (linked() !== ref && run(["link", "--project-ref", ref]) !== 0) fail("Could not link.");
  if (linked() !== ref) fail(`Link check failed: expected ${name}.`);
};

let code = 0;
try {
  if (!projects[target]) fail(`Choose one of: ${Object.keys(projects).join(", ")}.`);
  if (!["status", "dry-run", "push"].includes(action)) fail("Commands: status, dry-run, push.");
  if (extra.length !== rest.length) fail("Only --include-all is accepted.");
  link(target);
  console.log(`\n>>> Target: ${target.toUpperCase()} - ${projects[target].name} (${projects[target].ref})\n`);
  if (action === "status") code = run(["migration", "list", "--remote"]);
  else if (action === "dry-run") code = run(["db", "push", "--remote", "--dry-run", ...extra]);
  else {
    if (target === "live") {
      code = run(["db", "push", "--remote", "--dry-run", ...extra]);
      if (code !== 0) fail("The dry run failed. Fix that before pushing to live.");
      if (!process.stdin.isTTY) fail("A live push must be confirmed by a person in a terminal. Nothing was pushed.");
      const rl = createInterface({ input: process.stdin, output: process.stdout });
      const answer = await rl.question('Push the migrations above to the LIVE project? Type "live" to continue: ');
      rl.close();
      if (answer.trim() !== "live") fail("Cancelled. Nothing was pushed.");
    }
    const auto = !process.stdin.isTTY && target !== "live" ? ["--yes"] : [];
    code = run(["db", "push", "--remote", ...extra, ...auto]);
    if (code === 0) run(["db", "push", "--remote", "--dry-run"]);
  }
} catch (error) {
  if (!(error instanceof Refusal)) throw error;
  console.error(error.message);
  code = 1;
} finally {
  // Every path, including a refusal, ends on the test project.
  if (projects[target] && target !== "test") {
    console.log("\n>>> Linking back to the test project.");
    try {
      link("test");
    } catch (error) {
      console.error(error.message);
      code = 1;
    }
  }
}
process.exit(code);
