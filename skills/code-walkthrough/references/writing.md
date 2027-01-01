# Writing the walkthrough

## Tracks

A track is one story the traveler lives through. Aim for two to four tracks of three to ten scenes; the build warns past fourteen. Tracks 0, 3 and 4 are for tasks that have them: no tests on the path, no track 3. The player numbers the tabs from 1 in page order, so a track 0 shows as tab 1.

0. **The world the task lives in** (when the Gap step finds the reader lacks the domain). Its traveler is the domain object (a restore, a batch, a job), one lifecycle stage per scene, each scene on the real code that performs that stage. It usually gets its own map ([map-design.md](map-design.md)).
1. **The happy path, end to end.** One traveler from the entry point to where the task's change lands. The reader builds the mental model here, before anything goes wrong.
2. **The task's scenario.** The same path under the conditions the task is about: three requests at once, the failing input, the second rank, the feature that is missing. The thesis happens on the map in this track, on a scene whose map warns the region where it happens.
3. **What the tests pin down** (when the task will change tested code). What each existing test asserts, how it drives the code, and its blind spot. The blind spot is usually the first regression test to write.
4. **Design options preview** (when the task has more than one fix). Each option as a scene tagged `draft`, showing how the map would change and what it costs.

## Scenes

- **Title is the claim of the step**, a sentence: "to_bytes reads the whole compressed body into the heap", not "to_bytes".
- **One idea per scene**, in at most three short paragraphs. A scene that needs a fourth paragraph is two scenes.
- **Cite line numbers in the prose** ("line 95 takes the permit") so the reader's eye goes to the highlighted code.
- **Show the code you mention.** Every `file.ext:N` you cite sits in the scene's highlighted range or in a snippet beside it, in scene bodies, concept boxes, `intro`, sections and concept cards alike ([walk-format.md](walk-format.md), Snippets).
- **Bold the sentence that connects the step to the thesis**, at most once per scene.
- **Concrete numbers over adjectives**: "min(32, CPUs + 4), so 12 on 8 cores", not "a limited number".
- **The concept box teaches the one language or framework idea this scene needs**, at the moment it is needed: RAII where the permit is dropped, `let-else` where it first appears. Assume the reader knows programming but not this domain, system, language, framework or codebase. Title it with the term; one to three sentences.
- When a scene mixes tags, mark the inference in the prose ("inference, not measured:"; in Chinese, 「推論：」, see [writing-zh.md](writing-zh.md)).

## Sentences

In English, write in Simplified Technical English (ASD-STE100). It applies to `tldr`, glossary lines, scene bodies and back matter:

- **Short sentences, one claim each**: at most about 20 words. Split a sentence at its "and", "which" or semicolon.
- **Active voice with a named actor**: "the leader master returns the error".
- **One meaning per term**: the meaning its glossary line gives, under the same word on every scene. A new word reads as a new thing.
- **Plain word before identifier**: say what a thing is, then its code name: "the error field, `MasterErrorPB error`". After that, either name works.
- **Define before use**: a term first appears after its glossary line or in the scene that teaches it, as the Gap step planned.

### Chinese (zh-TW / zh-CN)

Keep the last four rules above. Drop the word count and the split at "and" / "which" / semicolons: applied to Chinese they chop the prose into fragments. Instead, follow [writing-zh.md](writing-zh.md):

- One claim per sentence, at any length; split where the claim changes, not at 和 / 而 / 並 / 、.
- Merge fragments that only make sense together; unpack nouns with more than two stacked 的.
- The plain verb, not 進行 + verb; at most one 被 per sentence, and only when the actor is unknown.
- Translate ideas, not English words: 「問題出在這裡」, not 「論點發生的地方」.
- zh-TW uses Taiwan wording: 掛鉤, 旗標, 量測, 執行緒, 預設.
- Mark an inference with 「推論：」, never with the English tag names (`fact：`, `infer：`, `draft：`).

A Chinese page also gets one editing pass after it builds ([writing-zh.md](writing-zh.md), Editing pass).

The page opens with two versions of the story. `tldr` comes first: three to five sentences that tell what happens to whom, with no identifiers, file names or `code` spans, so a newcomer can retell it. The `thesis` follows and names the mechanism in the code's own words.

## Glossary

One line per term from the Gap step, in order of first use. `def` is one plain sentence under the rules above. `goto` points at the scene that shows the term at work, when one does. A concept card is for a mechanism the reader will look up again; a glossary line is for a word they need before track 1.

## Back matter

- **Concept cards:** one per concept a reader would look up later, each linking (`goto`) to the scene where it is taught.
- **Design options table** (when there are options): one row per option including "today", one column per property the task cares about (memory held, latency, bytes on the wire, code it touches, risk). Green for better than today, red for a new cost. Title it as a draft.
- **Measurement plan** (when the task needs evidence): what to measure, where (unit harness, local server, real hardware the reader may lack), how before and after compare, and the test that fails today and passes after the change.
- **Claim status** (on a shared tracker): who said on the issue they are taking which part, and which open PRs touch the same files, with the date you checked.
- **Roadmap:** the first item is this page, done; the next item is concrete enough to start today; the last is the PR. Mark exactly one `next`.
- **Footnote:** what is out of scope and why, and a reminder that inferences are not measured.
