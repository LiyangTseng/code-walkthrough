#!/usr/bin/env node
// Build a code-walkthrough page: pull each source from git at the pinned SHA, check the walk against it,
// and inline everything into assets/player.html.
//
//   node build.mjs <walk.js> [--repo <git checkout>] [--out <page.html>]
//
// --repo defaults to the current directory; --out defaults to <walk dir>/<walk name>.html.
// Exits 1 on any error. Prints the fact-check list: every scene tagged "fact" with the lines it cites.

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, resolve, basename, join } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : dflt; };
const walkPath = args.find((a, i) => !a.startsWith("--") && !(i > 0 && args[i - 1].startsWith("--")));
if (!walkPath) { console.error("usage: node build.mjs <walk.js> [--repo <dir>] [--out <file>]"); process.exit(2); }
const walkFile = resolve(walkPath);
const walkDir = dirname(walkFile);
const repo = resolve(opt("--repo", process.cwd()));
const out = resolve(opt("--out", join(walkDir, basename(walkFile).replace(/\.js$/, "") + ".html")));

const errors = [], warnings = [];
const err = m => errors.push(m), warn = m => warnings.push(m);

const walkSrc = readFileSync(walkFile, "utf8");
if (/<\/script/i.test(walkSrc)) err("walk.js contains a literal </script; write it as <\\/script");
let W;
try { W = vm.runInNewContext(walkSrc + "\n;WALK", {}, { filename: walkFile }); }
catch (e) {
  const at = (String(e.stack).match(new RegExp(walkFile.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ":(\\d+)")) || [])[1];
  console.error(`walk.js does not evaluate${at ? ` (line ${at})` : ""}: ${e.message}` +
    (/is not defined/.test(e.message) ? "\n  a ${...} inside a backtick body is evaluated; write \\${ for a literal one" : ""));
  process.exit(1);
}

for (const k of ["title", "thesis", "sources", "tracks"]) if (!W[k]) err(`WALK.${k} is missing`);
if (!W.map && !(W.tracks || []).every(tr => tr.map)) err("WALK.map is missing (every track without its own map uses it)");
if (errors.length) { errors.forEach(e => console.error("error: " + e)); process.exit(1); }

// ---------- sources ----------
const git = (...a) => execFileSync("git", ["-C", repo, ...a], { encoding: "utf8", maxBuffer: 64 << 20 });
const pinned = W.sha && W.sha !== "WORKTREE";
if (pinned) {
  try { W.sha = git("rev-parse", "--verify", `${W.sha}^{commit}`).trim(); }
  catch { err(`sha ${W.sha} is not a commit in ${repo} (fetch it, or pass --repo)`); }
} else warn("WALK.sha is not set: sources are read from the working tree and links are not pinned");

const sources = {};
for (const [key, s] of Object.entries(W.sources)) {
  let text;
  try { text = pinned && !s.file ? git("show", `${W.sha}:${s.path}`) : readFileSync(resolve(repo, s.file || s.path), "utf8"); }
  catch { err(`source "${key}": cannot read ${s.path}${pinned ? " at " + W.sha.slice(0, 10) : ""}`); continue; }
  const lines = text.replace(/\n$/, "").split("\n");
  const [a, b] = s.lines || [1, lines.length];
  if (a < 1 || b > lines.length || a > b) { err(`source "${key}": lines ${a}-${b} outside 1-${lines.length} of ${s.path}`); continue; }
  sources[key] = { path: s.path, start: a, end: b, text: lines.slice(a - 1, b).join("\n"), lang: s.lang, unpinned: !pinned || !!s.file };
  if (s.file) warn(`source "${key}" read from disk (${s.file}): not pinned`);
}

// ---------- map ----------
// W.map, and each tracks[t].map that a track declares, checked the same way. `onMap` ends their errors: " on track 2's map", or "" for W.map.
function readMap(m, onMap) {
  let svgText = "";
  const mapSvg = m.svg && resolve(walkDir, m.svg);
  if (!mapSvg || !existsSync(mapSvg)) err(`map.svg not found: ${m.svg}${onMap}`);
  else {
    svgText = readFileSync(mapSvg, "utf8").replace(/<\?xml[^>]*>\s*/, "");
    if (!/^\s*<svg[\s>]/.test(svgText)) err(`map.svg must start with <svg${onMap}`);
    if (!/viewBox=/.test(svgText)) err(`map.svg needs a viewBox${onMap}`);
  }
  const svgIds = new Set([...svgText.matchAll(/\bid="([^"]+)"/g)].map(x => x[1]));
  const zones = m.zones || {};
  const actors = new Set((m.actors || []).map(a => a.id));
  const vb = (svgText.match(/viewBox="\s*([-\d.]+)[\s,]+([-\d.]+)[\s,]+([-\d.]+)[\s,]+([-\d.]+)/) || []).slice(1).map(Number);
  const inView = ([x, y]) => vb.length < 4 || (x >= vb[0] && y >= vb[1] && x <= vb[0] + vb[2] && y <= vb[1] + vb[3]);
  for (const [z, xy] of Object.entries(zones)) {
    if (!Array.isArray(xy) || xy.length !== 2) err(`zone "${z}" must be [x, y]${onMap}`);
    else if (!inView(xy)) err(`zone "${z}" [${xy}] is outside the viewBox ${vb.join(" ")}${onMap}`);
  }
  return { m, svgText, svgIds, zones, actors };
}
const baseMap = W.map ? readMap(W.map, "") : null;
const onTrackMap = t => W.tracks[t].map ? ` on track ${t + 1}'s map` : "";
const trackMaps = W.tracks.map((tr, t) => tr.map ? readMap(tr.map, onTrackMap(t)) : baseMap);
const trackSvgs = {};
W.tracks.forEach((tr, t) => { if (tr.map) trackSvgs[t] = trackMaps[t].svgText; });

// ---------- scenes ----------
const TAGS = new Set(["fact", "infer", "measure", "draft", "schematic"]);
const factList = [];
// code: { f, r: [[a, b], ...] } of a scene or an overview part. `fact` is its line on the fact-check list, or false.
function checkRanges(code, src, at, fact) {
  if (!Array.isArray(code.r) || !code.r.length) { err(`${at}: code.r must be [[a, b], ...]`); return; }
  code.r.forEach(([a, b]) => {
    if (!(a <= b && a >= src.start && b <= src.end)) err(`${at}: range ${a}-${b} outside ${src.path} ${src.start}-${src.end}`);
  });
  if (fact) factList.push(`${fact}\n      ${src.path}:${code.r.map(([a, b]) => a === b ? a : `${a}-${b}`).join(",")}`);
}
let sceneCount = 0;
W.tracks.forEach((tr, t) => {
  if (!tr.name) err(`track ${t + 1} has no name`);
  if (!tr.scenes || !tr.scenes.length) { err(`track ${t + 1} has no scenes`); return; }
  if (tr.scenes.length > 14) warn(`track ${t + 1} has ${tr.scenes.length} scenes; split it`);
  const { svgIds, zones, actors } = trackMaps[t];
  const onMap = onTrackMap(t);
  if (tr.scenes[0].carry && t > 0 && trackMaps[t - 1].m !== trackMaps[t].m) err(`${t + 1}.1: carry crosses into a different map; start this track from a blank state`);
  tr.scenes.forEach((sc, s) => {
    sceneCount++;
    const id = `${t + 1}.${s + 1}`;
    if (!sc.t) err(`${id}: no title (t)`);
    if (!sc.body) err(`${id}: no body`);
    if (!sc.tags || !sc.tags.length) err(`${id}: no evidence tag`);
    (sc.tags || []).forEach(k => TAGS.has(k) || err(`${id}: unknown tag "${k}"`));
    if (!sc.code) err(`${id}: no code range; every scene points at the lines it explains`);
    else {
      const src = sources[sc.code.f];
      if (!W.sources[sc.code.f]) err(`${id}: unknown source "${sc.code.f}"`);
      else if (src) checkRanges(sc.code, src, id, (sc.tags || []).includes("fact") && `${id}  ${sc.t}`);
    }
    (sc.frames || []).forEach((f, k) => {
      for (const [a, z] of Object.entries(f.at || {})) {
        if (!actors.has(a)) err(`${id} frame ${k + 1}: unknown actor "${a}"${onMap}`);
        const ok = z === "hidden" || Array.isArray(z) || zones[z] || (typeof z === "string" && z[0] === "@" && actors.has(z.slice(1)));
        if (!ok) err(`${id} frame ${k + 1}: actor ${a} -> unknown zone "${z}"${onMap}`);
      }
      for (const key of ["focus", "warn"]) (f[key] || []).forEach(x => svgIds.has(x) || err(`${id} frame ${k + 1}: ${key} id "${x}" not in map.svg${onMap}`));
      (f.glow || []).forEach(x => actors.has(x) || err(`${id} frame ${k + 1}: glow "${x}" is not an actor${onMap}`));
    });
    const words = (sc.body || "").replace(/<[^>]+>/g, "").length;
    if (words > 1100) warn(`${id}: body is ${words} chars; one idea per scene`);
  });
});
const isScene = g => Array.isArray(g) && W.tracks[g[0]] && W.tracks[g[0]].scenes[g[1]];
(W.concepts || []).forEach((c, i) => {
  if (c.goto && !isScene(c.goto)) err(`concept ${i + 1} "${c.h}": goto ${c.goto} is not a scene`);
});
(W.glossary || []).forEach((g, i) => {
  if (!g.term || !g.def) err(`glossary ${i + 1}: needs term and def`);
  if (g.goto && !isScene(g.goto)) err(`glossary ${i + 1} "${g.term}": goto ${g.goto} is not a scene`);
});

const attr = (tag, name) => (tag.match(new RegExp(`\\b${name}=["']([^"']*)["']`)) || [])[1];

// ---------- overview drawings ----------
// intro[].svg is drawn with the map's classes. Every shape that claims something (box, layer, arrow, lane) belongs to an entry of
// parts, and every part cites code or says infer: true, so nothing on the drawing is unsourced.
const template = readFileSync(join(here, "..", "assets", "player.html"), "utf8");
const pageIds = new Set([...template.matchAll(/<[a-z][^>]*\sid="([^"]+)"/g)].map(x => x[1]));
const introSvgs = {};
function readOverview(x, where) {
  const { svgText, svgIds } = readMap({ svg: x.svg }, ` (${where})`);
  introSvgs[W.intro.indexOf(x)] = svgText;
  for (const id of svgIds) if (pageIds.has(id)) err(`${where}: id "${id}" in ${x.svg} is one of the player's own ids; rename it`);
  const claimed = new Set();
  (x.parts || []).forEach((p, k) => {
    const at = `${where} part ${k + 1} "${p.name}"`;
    if (!p.name || !p.text) err(`${at}: needs name and text`);
    if (!Array.isArray(p.ids) || !p.ids.length) err(`${at}: needs ids, the shapes it explains`);
    else p.ids.forEach(id => { claimed.add(id); if (!svgIds.has(id)) err(`${at}: id "${id}" not in ${x.svg}`); });
    if (p.goto && !isScene(p.goto)) err(`${at}: goto ${p.goto} is not a scene`);
    if (!p.code) { if (!p.infer) err(`${at}: needs code, or infer: true`); return; }
    const src = sources[p.code.f];
    if (!W.sources[p.code.f]) err(`${at}: unknown source "${p.code.f}"`);
    else if (src) checkRanges(p.code, src, at, !p.infer && at);
  });
  for (const [tag] of svgText.matchAll(/<[a-z]+\b[^>]*\bclass="[^"]*\b(?:box|layer|arrow|lane)\b[^>]*>/g)) {
    const id = attr(tag, "id");
    if (!id || !claimed.has(id)) err(`${where}: ${id ? `"${id}"` : tag.slice(0, 80)} is drawn but no part explains it`);
  }
}

// ---------- snippets and citations ----------
// An HTML field may hold <pre class="snip" data-src="key" data-r="a-b"></pre>; the player fills it from the sources.
// A file.ext:N or file.ext:a-b citation in a field must be shown in the same scope: a snip in that field or, in a
// scene, the scene's code range or a snip in its body or concept.
const rng = (a, b) => a === b ? `${a}` : `${a}-${b}`;
const scopes = [];   // { where, html, shown: [{ path, a, b }], fact }
W.tracks.forEach((tr, t) => (tr.scenes || []).forEach((sc, s) => {
  const src = sc.code && sources[sc.code.f];
  const shown = src && Array.isArray(sc.code.r) ? sc.code.r.map(([a, b]) => ({ path: src.path, a, b })) : [];
  scopes.push({ where: `${t + 1}.${s + 1}`, html: `${sc.body || ""}\n${sc.concept || ""}`, shown, fact: (sc.tags || []).includes("fact") });
}));
(W.intro || []).forEach((x, i) => {
  if (!x.title) err(`intro ${i + 1}: needs a title`);
  if (x.svg) readOverview(x, `intro ${i + 1} "${x.title}"`);
  else if (x.parts) err(`intro ${i + 1} "${x.title}": parts needs svg`);
  scopes.push({ where: `intro ${i + 1} "${x.title}"`, html: `${x.intro || ""}\n${x.html || ""}`, shown: [] });
});
(W.sections || []).forEach((x, i) => scopes.push({ where: `section ${i + 1} "${x.title}"`, html: `${x.intro || ""}\n${x.html || ""}`, shown: [] }));
(W.concepts || []).forEach((x, i) => scopes.push({ where: `concept ${i + 1} "${x.h}"`, html: x.p || "", shown: [] }));

const CODE_EXT = new Set("rs py js mjs cjs ts tsx jsx go c h cc cpp cxx hpp hh cu cuh java kt scala cs rb php swift m mm sh proto sql yaml yml toml json".split(" "));
const pathIs = file => p => p === file || p.endsWith("/" + file);
for (const sc of scopes) {
  for (const [tag] of sc.html.matchAll(/<pre\b[^>]*\bclass=["'][^"']*\bsnip\b[^>]*>/g)) {
    const key = attr(tag, "data-src"), r = attr(tag, "data-r") || "";
    const m = r.match(/^(\d+)(?:-(\d+))?$/), src = sources[key];
    if (!W.sources[key]) { err(`${sc.where}: snip data-src "${key}" is not a source`); continue; }
    if (!m) { err(`${sc.where}: snip ${key} data-r "${r}" must be "a-b" or "a"`); continue; }
    if (!src) continue;   // the source already failed to load
    const a = +m[1], b = +(m[2] || m[1]);
    if (!(a <= b && a >= src.start && b <= src.end)) { err(`${sc.where}: snip ${key}:${r} outside ${src.path} ${src.start}-${src.end}`); continue; }
    sc.shown.push({ path: src.path, a, b });
    const i = sc.fact ? factList.findIndex(l => l.startsWith(sc.where + "  ")) : -1;
    if (i >= 0) factList[i] += `\n      ${src.path}:${rng(a, b)} (snip)`;
  }
  const text = sc.html.replace(/<[^>]+>/g, "");
  for (const [cite, file, ext, a, b = a] of text.matchAll(/([\w./-]+\.([A-Za-z]\w*)):(\d+)(?:-(\d+))?/g)) {
    const keys = Object.keys(W.sources).filter(k => pathIs(file)(W.sources[k].path));
    if (!keys.length && !CODE_EXT.has(ext.toLowerCase())) continue;   // host:port, not a file
    if (sc.shown.some(x => pathIs(file)(x.path) && x.a <= +a && +b <= x.b)) continue;
    const src = keys.length === 1 && sources[keys[0]];
    const fix = !keys.length ? ` (and a source for ${file})`
      : keys.length > 1 ? ` (data-src is one of ${keys.join(", ")})`
      : src && (+a < src.start || +b > src.end) ? ` (and widen source "${keys[0]}" lines ${src.start}-${src.end})` : "";
    warn(`${sc.where}: cited but not shown: ${cite}; add <pre class="snip" data-src="${keys.length === 1 ? keys[0] : "<source key>"}" data-r="${rng(+a, +b)}"></pre>${fix}, or drop the line number`);
  }
}

if (W.tldr && /<code/i.test(W.tldr)) warn("tldr has a <code> span; tell it in plain words, with no identifiers");

if (errors.length) {
  errors.forEach(e => console.error("error: " + e));
  warnings.forEach(w => console.error("warning: " + w));
  console.error(`\n${errors.length} error(s); nothing written.`);
  process.exit(1);
}

// ---------- assemble ----------
const json = JSON.stringify(sources).replace(/<\//g, "<\\/");
const escAttr = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
const html = template
  .replace("@@LANG@@", () => escAttr(W.lang || (W.ui === "zh-TW" ? "zh-Hant-TW" : "en")))
  .replace("@@TITLE@@", () => escAttr(W.title))
  .replace("@@MAP@@", () => baseMap ? baseMap.svgText : "")
  .replace("@@WALK@@", () => `${walkSrc}\n;WALK.sha = ${JSON.stringify(W.sha || "")};\nWALK.sources = ${json};` +
    Object.entries(introSvgs).map(([i, t]) => `\nWALK.intro[${i}].svgText = ${JSON.stringify(t).replace(/<\//g, "<\\/")};`).join("") +
    (Object.keys(trackSvgs).length ? `\nWALK.trackSvgs = ${JSON.stringify(trackSvgs).replace(/<\//g, "<\\/")};` : ""));
writeFileSync(out, html);

warnings.forEach(w => console.error("warning: " + w));
const kb = Math.round(Buffer.byteLength(html) / 1024);
if (kb > 1024) console.error(`warning: page is ${kb} KB; trim sources to the line ranges the scenes use`);
console.log(`wrote ${out} (${kb} KB): ${W.tracks.length} tracks, ${sceneCount} scenes, ${Object.keys(sources).length} sources${pinned ? " at " + W.sha.slice(0, 10) : ""}`);
console.log(`\nfact-check list: re-read each range and confirm the scene says only what those lines show (${factList.length}):`);
factList.forEach(l => console.log("  " + l));
