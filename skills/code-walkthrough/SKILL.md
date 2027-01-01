---
name: code-walkthrough
description: Walkthrough page that follows one concrete request, value or job through real code pinned at a commit, step by step beside an animated map, to give the background, context and motivation of a task. Use before implementing a GitHub issue, PR, bug fix or feature the user wants to understand first, or when they ask to be walked through how something flows through a codebase.
---

# Code walkthrough

A walkthrough is an interactive page that answers one question about a codebase: why does this task exist, and where in the code does it land? It follows one **traveler** (a request, a token, a batch, a message) through real code **pinned** at a commit. At the top, a plain-language summary and a glossary of the terms the page uses; on the left, the source with the lines each step explains highlighted; on the right, a map the traveler moves across and a narration that carries one idea per step; below, the concepts, the design options and the road to done.

The reader is about to change this code. They should leave knowing the path, the mechanism behind the task, which claims are verified and which are not, and their next move.

## Evidence tags

Every scene carries at least one tag, and the reader trusts the page only as far as the tags are honest:

- `fact`: you read the cited lines at the pinned commit and they show what the scene says.
- `infer`: follows from facts by reasoning but no line shows it (allocator behavior, a performance effect, what a library does inside).
- `measure`: needs a number or an experiment before anyone relies on it. Say what would measure it.
- `draft`: a design that is not decided.
- `schematic`: the map simplifies something (one permit drawn where there are twelve). Say what it simplifies.

A scene that mixes tags says in its body which sentence carries which. When unsure between `fact` and `infer`, it is `infer`.

## Steps

Work in a directory outside the user's repository (the scratchpad if there is one), e.g. `walk-<slug>/` holding `walk.js` and `map.svg`. `<skill>` below is this skill's base directory.

1. **Frame.** Read the task's source in full: the issue with every comment, the PRs and issues it links, the discussion it came from. A PR, bug report, design doc or plain question works the same way; for a question, the answer is the thesis. Pin the commit: the tip of the default branch after a fetch, unless the task names one. Then write two sentences: the **thesis**, naming the mechanism that makes the task necessary (an ordering, a missing bound, an extra copy, a lost signal), and what done looks like for the user's task.
   Last, write the `tldr`: the same story in three to five plain sentences with no identifiers, for a reader new to the project ([writing.md](references/writing.md), Sentences).
   Done when the thesis names a mechanism you could point at in code, not a topic, and the `tldr` tells it without a single identifier or file name.

2. **Gap.** List every term the reader needs to follow the thesis and does not know yet. Assume they know programming and nothing else here, and sort the terms into four layers:
   - **domain**: what the product does and why (point-in-time restore, a KV cache);
   - **system**: the processes and roles at run time (a master, the Raft leader);
   - **repo**: which folder or module holds what;
   - **language**: features of the language or framework (`let-else`, RAII, SFINAE).

   For each term write one plain sentence and name the scene that will teach it. A term one sentence covers becomes a `glossary` line ([walk-format.md](references/walk-format.md)); a term that needs a mechanism becomes a concept box or its own scenes; a domain process the thesis depends on (a restore, a batch's life) becomes track 0 ([writing.md](references/writing.md), Tracks).
   Done when every term in the thesis and in every scene title has a glossary line or a scene that teaches it before it is used.

3. **Trace.** Choose the traveler: the smallest concrete thing whose path crosses the place the task changes. Follow it from its entry point to that place, hop by hop, and keep a trace list of `path:lines — what happens — tag`. Read the existing tests that guard the path, and note what they cannot see. Read the code at the pinned commit (`git show <sha>:<path>`), not the working tree.
   When the Gap step calls for track 0, trace the domain object's lifecycle the same way: one entry per stage, with the line range that performs it.
   Done when every hop from entry to the change site, and every track 0 stage, is a line range you read, and nothing in the thesis rests on a line you did not read.

4. **Script.** Turn the trace into tracks and scenes, following [writing.md](references/writing.md): track 0 when the Gap step calls for it; the happy path end to end; the task's scenario, where the thesis happens on the map; then, when they earn it, what the tests pin down and a preview of design options.
   Done when each scene has one idea, one code range and its tags, and every term in its title passes the Gap check.

5. **Map.** Draw `map.svg` and declare its zones and actors, following [map-design.md](references/map-design.md). One map per track that needs its own.
   Then make the **system overview**, one still drawing before the tracks that shows where the task sits in the running system. Every page gets one; on a small repository it is small. Draw it with the `archify` skill, following [map-design.md](references/map-design.md) (System overview). If that skill is not installed, build the page without the overview and say so in one line when you deliver.
   Done when, on every map, each component its track's traveler crosses is a region with an id, every mark has a legend entry, and the overview marks the task's components and links them to their scenes.

6. **Back matter.** Add concept cards, the design options table, the measurement plan, the claim status when others may be on the same task (who commented that they are taking it, which open PRs touch these files), the roadmap whose first item, done, is this page, and an out-of-scope footnote. [writing.md](references/writing.md) covers each.

7. **Build and check.** Write `walk.js` to [walk-format.md](references/walk-format.md), then run:

   ```bash
   node <skill>/scripts/build.mjs walk.js --repo <checkout of the repo>
   ```

   It pulls each source from git at the pinned commit, rejects ranges, zones and ids that do not exist, and prints the **fact-check list**: every `fact` scene with the lines it cites. A passing build proves only that the ranges exist, not that they are the right lines. Re-open each range and confirm the scene claims only what those lines show; fix the range, retag, or rewrite every scene that does not match.
   Then look at the page. With a browser at hand, step through every scene (`page.html#2.3` opens track 2, scene 3; headless Chrome's `--screenshot` works too) and check that each frame puts the actors where the narration says they are.
   For a Chinese page, give the prose one editing pass with the checklist in [writing-zh.md](references/writing-zh.md) (Editing pass): copy `walk.js` to `walk.before.js`, edit wording only, keeping every fact, number, line number, `<code>` span, id, tag and level of certainty, then run `node <skill>/scripts/check-rewrite.mjs walk.before.js walk.js` and rebuild.
   Every part of the page lives in `walk.js`: background in `intro`, cited code in snippets. To add to a page, change `walk.js` and rebuild; the built HTML is output only.
   Done when the build passes with no "cited but not shown" warning, every entry on the fact-check list is confirmed, every scene's map matches its narration, and on a Chinese page `check-rewrite.mjs` reports no difference you did not intend.

8. **Deliver.** Publish the built HTML as an artifact when an artifact tool is available; otherwise give the user the file path to open in a browser. Reply with the thesis, the link, and the roadmap's next step. Keep `walk.js` and `map.svg`: rebuilding against a newer commit is how the page follows the code.

## Revising

Reader feedback goes back through the steps and into `walk.js`. Find the kind of feedback, redo its step, then rebuild:

- **"Too steep", "I need background"**: redo Gap. Add `tldr` and glossary lines; when the missing piece is a process, add track 0 on its own map ([writing.md](references/writing.md), Tracks).
- **"Explain X", where X is a process**: a track or scenes, each with its code range and frames.
- **"Explain X", where X is a term**: a glossary line, or a concept box in the scene where it first matters.
- **"Show me the code"**: a snippet beside the citation, or a scene on that range ([walk-format.md](references/walk-format.md), Snippets).
- **Static background** (a repo map, a table): an `intro` entry.

Then run Build and check again on the whole page.
Done when the build passes with no "cited but not shown" warning, the fact-check list is confirmed for every new or changed scene, and you have looked at each of them.

## Language

Write the page in the user's language; for Chinese, follow [writing-zh.md](references/writing-zh.md). `ui: "zh-TW"` or `ui: "en"` picks the player's built-in labels; `uiOverrides` replaces any of them for another language.
