# walk.js format

`walk.js` declares one object, `const WALK = { ... }`. The build evaluates it, fills in the sources from git, and inlines it into the player. Keep it data plus the optional `wire` and `onFrame` functions; nothing else runs at load. A complete example: [`examples/sglang-decompression-queue/walk.js`](https://github.com/LiyangTseng/code-walkthrough/blob/main/examples/sglang-decompression-queue/walk.js).

Required: `title`, `thesis`, `sources`, `tracks`, and `map` unless every track has its own. Everything else is optional; leave out what the walkthrough does not use.

Write `body`, `concept` and section HTML as backtick template literals, and write a literal `${` inside them as `\${`: the build evaluates the file, so `${id}` in prose fails with "id is not defined".

```js
const WALK = {
  id: "repo-issue-123",              // localStorage key for the reader's position
  title: "Decompression queue memory", // 2–5 words, also the <title>
  ui: "en",                          // "en" | "zh-TW": the player's labels
  uiOverrides: {},                   // optional: replace any label (see UI_PRESETS in assets/player.html)
  eyebrow: "owner/repo #123 · area",
  tldr: "Three to five plain sentences, no identifiers.",   // optional, shown above the thesis
  thesis: "One sentence; <b>bold</b> the mechanism.",
  repoUrl: "https://github.com/owner/repo",
  sha: "full or short commit",       // the pin; the build resolves it to the full SHA
  links: [{ label: "issue #123", href: "https://..." }],
  sources: { /* below */ },
  map: { /* map-design.md */ },
  glossary: [],                      // optional, shown before the tracks, below
  intro: [],                         // optional background sections before the tracks, below
  tracks: [ /* below */ ],
  concepts: [], sections: [], roadmap: [], footnote: "",   // back matter, below
};
```

Take `repoUrl` from `git remote get-url origin` (as an `https://` URL). With no remote, leave it out: the page then shows no GitHub links. `blobUrl(path, a, b)` may replace `repoUrl` for a host whose links are not GitHub-shaped. With no `sha`, sources come from the working tree and the page shows them as unpinned; use that only for uncommitted code.

## sources

```js
sources: {
  rd:  { path: "src/http/request_decompression.rs" },            // whole file
  app: { path: "src/http/app.rs", lines: [176, 221] },            // a slice
  gen: { path: "build/gen.py", file: "build/gen.py", lang: "python" }, // read from disk, unpinned
}
```

Keys are short names scenes refer to. Line numbers on the page are the file's real numbers. Slice large files to the part the scenes use: the build warns past 1 MB. `lang` is inferred from the extension (rust, python, js/ts, go, c/cpp/cuda, java/kotlin); set it when the extension says nothing.

## Before the tracks

```js
tldr: "A user asks to restore the database to last Tuesday. The server says yes and starts. The tool then asks how it is going, and gets an error.",
glossary: [{ term: "Raft leader", def: "The one master that accepts changes; the others copy its log.", goto: [0, 2] }],  // goto optional, [track, scene], 0-based
```

`tldr` and glossary `def` are HTML, written to the Sentences and Glossary rules in [writing.md](writing.md). The build rejects a glossary line with no `term` or `def`, or a `goto` that is not a scene, and warns when `tldr` holds a `<code>` span.

```js
intro: [{ title: "Background: point-in-time restore", intro: "One plain sentence under the title.",
          html: `<p>The master records the restore in catalog_manager.cc:410-418:</p>
<pre class="snip" data-src="cm" data-r="410-418"></pre>` }],
```

`intro` holds the background the reader needs before track 1: a domain process, a system role, a table of terms that need more than a glossary line. It has the same shape as `sections` and renders between the glossary and the tracks.

An `intro` entry may also carry a drawing, which is how a page gets its system overview ([map-design.md](map-design.md), System overview). The drawing and the list of its parts render above `html`:

```js
intro: [{ title: "Where this lives", intro: "One write (W) and one read (R). Not drawn: merges, other engines.",
          svg: "overview.svg",       // beside walk.js, same rules as map.svg
          parts: [
            { ids: ["ov-sink", "ov-w1"],               // the shapes this part explains
              name: "W1 write side", text: "An INSERT creates one sink.",
              code: { f: "wr", r: [[6915, 6924]] },    // as in a scene; shown folded under the part
              goto: [0, 0] },                          // optional; makes the part's boxes clickable
            { ids: ["ov-lb"], name: "Load balancer", text: "Not in this repository.", infer: true },
          ] }],
```

Every `box`, `layer`, `arrow` and `lane` in the drawing needs an `id` that some part lists. The build rejects one that is missing, a part with neither `code` nor `infer: true`, and an id the player itself uses. Parts with `code` join the fact-check list. Give a cited file its own small source slice, so the page stays light.

## tracks and scenes

```js
tracks: [
  { name: "One request end to end",
    map: { /* optional: this track's own map, same shape as WALK.map */ },
    scenes: [
    { t: "to_bytes reads the whole body into the heap",
      code: { f: "rd", r: [[89, 94], [36, 43]] },   // source key, highlighted ranges
      tags: ["fact"],                                // evidence tags, SKILL.md
      frames: [ {...}, {...} ],                      // map states, map-design.md
      carry: false,                                  // true: start from the previous scene's final state
      body: `<p>...</p>`,                            // HTML: p, ol, ul, pre, code, strong
      concept: `<span class="ct">Bytes</span>...`,  // optional concept box
      wire(root) { /* optional: wire inputs in body */ } },
  ] },
],
```

- The GitHub link above the code spans the first range's start to the last range's end, so list the main range first.
- `wire(root)` runs each time the scene opens, with the narration element; use it for a calculator (`<div class="calc">` with labelled inputs and a `<div class="calc-out">`).
- Readers can link a scene as `page.html#2.3` (track 2, scene 3).
- A track with its own `map` draws on it, with its own `map.svg`, zones, actors and legend; every other track draws on `WALK.map`. Frames name zones, actors and ids of their own track's map. `carry` on a track's first scene needs the previous track to share its map.

## Snippets

```html
<pre class="snip" data-src="rd" data-r="89-94"></pre>   <!-- data-r: "a-b" or one line "a" -->
```

A snippet shows real lines of a source inline, with their line numbers, syntax highlighting and a GitHub link. Leave the element empty; the player fills it from `sources`. It works in scene `body` and `concept`, `intro[].html`, `sections[].html` and `concepts[].p`; the one-sentence `intro` line under a section title holds prose only. Use one where prose cites code that the scene's range does not show, and in every `intro` or section that cites code.

The build rejects a snippet whose `data-src` is not a source key or whose range falls outside that source's `lines`, and lists the snippets of `fact` scenes on the fact-check list. It warns "cited but not shown" for each `file.ext:N` or `file.ext:a-b` in these fields that no snippet in the same field covers (in a scene: no snippet in its body or concept, and not its code range). The warning names the snippet to add.

## Back matter

```js
concepts: [{ h: "OwnedSemaphorePermit", p: "One or two sentences.", goto: [0, 4] }],   // goto: [track, scene], 0-based
sections: [{ title: "Design options (draft)", intro: "Green is better than today; red is a new cost.", html: `...` }],
roadmap: [{ title: "Understand the path", text: "this page.", status: "done" },   // done | next | todo
          { title: "Measure before", text: "...", status: "next" }],
footnote: "Out of scope: ...",
```

Section HTML can use the player's classes: `tbl-wrap` around a `table`; `g` and `b` spans for better and worse; `cards` holding `panel card` divs; and `<button class="goto" data-go="1,2">` to jump to a scene (0-based track, scene).
