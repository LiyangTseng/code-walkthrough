# Writing a Chinese walkthrough

For pages in zh-TW or zh-CN. It replaces the sentence-length rules of [writing.md](writing.md) (Sentences) and keeps everything else there: one claim per sentence, a named actor, one meaning per term, plain word before identifier, define before use.

The examples come from a zh-TW ClickHouse walkthrough that was rewritten with this guide. Every code span, number and line number survived the rewrite.

## Sentences

Simplified Technical English is an English standard. Its 20-word limit and its "split at and / which / semicolon" rule chop Chinese into fragments, so in Chinese:

- **Do not count words or force short sentences.** A Chinese sentence carries one claim when it has one subject and one predicate chain, however many characters that takes. Commas join clauses that belong together.
- **Do not split at 和, 而, 並 or 、.** Split where the claim changes.
- **Merge fragments that only make sense together.**
  Before: 「這一軌先看 `max_insert_threads = 1` 的情況：只有一個 sink。這是 issue 表格的第一列，11 個請求。」
  After: 「這一軌先看 `max_insert_threads = 1`，只有一個 sink，對應 issue 表格第一列的 11 個請求。」
- **Unpack stacked 的.** Two 的 in one noun phrase is the limit; turn the rest into a clause.
  Before: 「寫入並 commit 一個 part 的其餘 Keeper 請求」
  After: 「commit 一個 part 需要的其他 Keeper 請求」
- **Use the verb, not 進行 + verb.** 「進行檢查」 → 「檢查」, 「進行寫入」 → 「寫入」.
- **One 被 per sentence at most, and only when the actor is unknown.** Name the actor and make it the subject.
  Before: 「第 288 行的 `tryGet` 被 `!quorum_parallel` 略過。」
  After: 「第 288 行的 `!quorum_parallel` 會跳過 `tryGet`。」
- **Translate the idea, not the English words.** A calque reads as a riddle.
  Before: 「論點發生的地方」 (the thesis region in the legend). After: 「問題出在這裡」.
  Before: 「Claim 狀態」. After: 「認領狀態」.
- **zh-TW uses Taiwan wording**: 掛鉤 (hook), 旗標 (flag), 量測 (measure), 程式碼, 執行緒, 預設, 記憶體, 伺服器. Not 掛勾, 標誌位, 測量 (for benchmarks), 代碼, 線程, 默認, 內存, 服務器. zh-CN uses the mainland terms.
- **Keep identifiers in their own language**: a code name stays in `<code>`, untranslated. Glossary terms may pair both: 「副本（replica）」.
- **Pronouns**: use 對方, the role (回報者) or the name, not 他 / 她, unless the person's pronoun is known.

## Evidence in prose

The scene's `tags` carry the evidence level. Inside Chinese prose, do not prefix sentences with the English tag names (`fact：`, `infer：`, `schematic：`, `draft：`). Mark only what is not a fact:

- an inference: 「推論：」, or 「推論，未量測：」 when a number is involved;
- a schematic simplification: say what the map simplifies, 「地圖只畫了 4 個 sink，實驗是 10 個。」;
- a draft: 「草案：」.

Unmarked sentences in a scene read as facts, so a scene tagged only `infer` still marks its inferred sentences.

## Editing pass

After `walk.js` passes the build, give every prose field (`title`, `tldr`, `thesis`, glossary `def`, scene `t`, `body`, `concept`, frame `note`, legend text, `intro`, sections, cards, roadmap, footnote) one editing pass with the checklist below. Save the file as `walk.before.js` first.

The pass changes wording only. It keeps exactly as they are: every fact, number, line number, `<code>` span, id, link, `<b>`/`<strong>` span, evidence tag and the certainty of each claim (可能 stays 可能; a plan does not become done; correlation does not become cause). A paragraph with no problem stays as it is.

Then check the rewrite:

```bash
node <skill>/scripts/check-rewrite.mjs walk.before.js walk.js
```

It compares code spans, numbers, evidence tags and bold spans between the two files and lists any that were lost or added. Restore each one, or confirm it was intended (「0 個 assignee」 → 「沒有 assignee」 reports a lost 0). Then rebuild.

### Checklist

The pattern groups A–F follow [humanizer-zh](https://github.com/op7418/humanizer-zh) (MIT, commit `f4518a8`), condensed and adapted to walkthrough pages. Its full guide covers general prose and has more examples.

**A. Set-up instead of statement**
- 「不是 X，而是 Y」 when nobody claimed X. State Y.
- A one-line closer or dramatic fragment after a paragraph that already made the point.
- Aphorisms (「這就是效能的本質」) and arguing with an imagined reader (「你可能會以為……」).
- Warm-up openers: 「值得注意的是」「我們先來看看」「簡單來說」.

**B. Formula rhythm**
- Forced triads: three items where the code has two or four.
- Paragraphs or sentences that start the same way three times.
- Dashes (——) as an all-purpose joint; use a comma, a colon or a new sentence.
- Stacked hedges: 「可能在某種程度上似乎」. Keep one, the one the evidence supports.
- Coined compounds and hyphenated jargon the code does not use.
- Passive or subjectless sentences where the actor is known (see Sentences).

**C. Inflation and borrowed authority**
- High-frequency filler: 至關重要, 深入探討, 無縫, 賦能, 全面, 顯著 (unless measured).
- Inflated meaning: 「這一行程式碼揭示了整個系統的設計哲學」.
- Vague links: 「與效能息息相關」. Say how: which number moves, by how much.
- Sales tone and appeals to authority (「業界普遍認為」) without a source.
- Avoiding 是 / 有 with 作為 / 擔任 / 具備: 「`onStart` 作為生命週期掛鉤」 → 「`onStart` 是生命週期掛鉤」.

**D. Formula layout**
- Bold as decoration. The page bolds one sentence per scene, the one tied to the thesis ([writing.md](writing.md), Scenes).
- Headings or labels that repeat the sentence under them.
- Quotes and punctuation: 「」 for zh-TW quotes (“” for zh-CN), full-width ，。：； in Chinese text, half-width inside code.

**E. Chat and draft residue**
- Assistant tone: 「希望這對你有幫助」「如果你有任何問題」.
- Knowledge-boundary disclaimers instead of an evidence tag: 「據我所知」. Use 「推論：」 or a `measure` tag.
- A first sentence that restates the title.
- Talk about earlier drafts: 「修正後」「如上一版所述」.

**F. Chinese-specific**
- Stacked 的, 進行 + verb, stacked 被 (see Sentences).
- Runs of four-character phrases (高效穩定、簡潔明瞭).
- 「隨著……的發展」 openers.
- Stock closers: 「總而言之」「綜上所述」 before a summary the reader just read.
