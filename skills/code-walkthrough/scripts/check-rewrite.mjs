#!/usr/bin/env node
// Check that a prose-only rewrite of walk.js changed no facts a reader relies on.
//
//   node check-rewrite.mjs <walk.before.js> <walk.js>
//
// Compares, as multisets, between the two files: every <code> span, every number, every quoted evidence tag
// ("fact", "infer", ...), and the count of <b>/<strong> spans. Prose around them may change freely.
// Exits 1 and lists what was lost or added when any of them differ.

import { readFileSync } from "node:fs";

const [beforePath, afterPath] = process.argv.slice(2);
if (!beforePath || !afterPath) { console.error("usage: node check-rewrite.mjs <walk.before.js> <walk.js>"); process.exit(2); }

const TAGS = /"(fact|infer|measure|draft|schematic)"/g;
const extract = text => ({
  "code span": [...text.matchAll(/<code>([\s\S]*?)<\/code>/g)].map(m => m[1]),
  // Drop code spans first so a number inside one is counted once, as part of its span.
  number: [...text.replace(/<code>[\s\S]*?<\/code>/g, " ").matchAll(/\d+(?:[.,]\d+)*/g)].map(m => m[0]),
  "evidence tag": [...text.matchAll(TAGS)].map(m => m[1]),
  "bold span": [...text.matchAll(/<(b|strong)>/g)].map(() => "<b>/<strong>"),
});

const count = list => list.reduce((m, x) => m.set(x, (m.get(x) || 0) + 1), new Map());
const a = extract(readFileSync(beforePath, "utf8"));
const b = extract(readFileSync(afterPath, "utf8"));

let bad = 0;
for (const kind of Object.keys(a)) {
  const ca = count(a[kind]), cb = count(b[kind]);
  for (const key of new Set([...ca.keys(), ...cb.keys()])) {
    const d = (cb.get(key) || 0) - (ca.get(key) || 0);
    if (d) { bad++; console.log(`${d < 0 ? "lost" : "added"} ${kind} ×${Math.abs(d)}: ${key}`); }
  }
}
if (bad) { console.log(`\n${bad} difference(s). Restore them, or confirm each one is intended.`); process.exit(1); }
console.log(`ok: ${a["code span"].length} code spans, ${a.number.length} numbers, ${a["evidence tag"].length} tags, ${a["bold span"].length} bold spans unchanged`);
