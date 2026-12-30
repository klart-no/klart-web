// Rebuilds tests/fixtures/iana-special-registry.json from IANA's IPv4 and IPv6
// special-purpose address registries. The calendar-link address check is
// compared with that file by tests/icalFetch.test.ts.
//
//   npm run registry:refresh
//
// Then run `npm test`. If a test fails, a range in the registry is missing
// from src/lib/ical/fetchFeed.ts: add it there and commit both files.

import { writeFileSync } from "node:fs";
import ipaddr from "ipaddr.js";

const sources = [
  "https://www.iana.org/assignments/iana-ipv4-special-registry/iana-ipv4-special-registry-1.csv",
  "https://www.iana.org/assignments/iana-ipv6-special-registry/iana-ipv6-special-registry-1.csv",
];
const target = new URL("../tests/fixtures/iana-special-registry.json", import.meta.url);

// Minimal CSV reader: quoted fields, doubled quotes, commas inside quotes.
function rows(text) {
  const out = [];
  let row = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some((x) => x !== "")) out.push(row);
      row = [];
    } else cell += c;
  }
  if (cell !== "" || row.length) { row.push(cell); out.push(row); }
  return out;
}

const plain = (s) => s.replace(/\s*\[\d+\]/g, "").trim();

// First and last address of a block, written the way ipaddr.js prints them.
function ends(block) {
  const [addr, bits] = ipaddr.parseCIDR(block);
  const bytes = addr.toByteArray();
  const total = bytes.length * 8;
  let value = 0n;
  for (const b of bytes) value = (value << 8n) | BigInt(b);
  const host = (1n << BigInt(total - bits)) - 1n;
  const make = (v) => {
    const out = [];
    for (let i = bytes.length - 1; i >= 0; i--) out[i] = Number((v >> BigInt((bytes.length - 1 - i) * 8)) & 0xffn);
    const a = ipaddr.fromByteArray(out);
    return a.kind() === "ipv6" ? a.toRFC5952String() : a.toString();
  };
  return [make(value & ~host), make(value | host)];
}

const entries = [];
for (const url of sources) {
  const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`download failed (${res.status}) for ${url}`);
  const [head, ...body] = rows(await res.text());
  const col = (name) => head.indexOf(name);
  const c = { block: col("Address Block"), name: col("Name"), end: col("Termination Date"), reach: col("Globally Reachable") };
  if (Object.values(c).some((i) => i < 0) || body.length < 15) {
    throw new Error(`unexpected layout in ${url}`);
  }
  for (const r of body) {
    const word = plain(r[c.reach]);
    const reachable = word === "True" ? true : word === "False" ? false : null;
    const deprecated = !["", "N/A"].includes(r[c.end].trim());
    for (const part of r[c.block].split(",")) {
      const block = plain(part);
      const [first, last] = ends(block);
      entries.push({ block, name: r[c.name].trim().replace(/^"|"$/g, ""), reachable, deprecated, first, last });
    }
  }
}

const file = { source: sources, fetched: new Date().toISOString().slice(0, 10), entries };
writeFileSync(target, JSON.stringify(file, null, 1) + "\n");
console.log(`${entries.length} blocks written`);
