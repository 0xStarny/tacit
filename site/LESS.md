# Less: the reduction pass (client feedback, 2026-12-11)

The client: "better overall, but still far too busy and not minimal enough; animations nice but must stay discreet;
there is an enormous amount of text, it is absurd, far far too much everywhere."

This pass removes, it does not add. Target: about a third of the current words in every section.

## Word budget, hard limits
- Section: one title of at most 6 words, and at most ONE sentence under it (15 words max). Nothing else above the visual.
- Inside a box or panel: at most 3 label/value rows. No helper sentences, captions, footnotes, "?" tips, sub-labels
  under values, notes under fields, status lines, "read at" timestamps, source credits under art.
- Buttons: at most 2 per section, 1 to 3 words each.
- Lists of links (docs, integrations, footer columns): keep the few that matter; footer at most 3 short columns of
  at most 4 links.
- If a fact needs a sentence to be understood, drop the fact rather than add the sentence.

## Calm
- One visual idea per section. Remove secondary art, second animations, decorative strips, marquees.
- Animation stays: slower (at least half the current speed), quieter (lower contrast and density of characters,
  fewer orange glyphs: orange for one thing at most), smaller area. Nothing moves in the reading column. No autoplay
  carousels that change text by themselves; the visitor switches.
- More empty space: larger gaps between title and visual and between sections; fewer boxes inside boxes.

## Unchanged
LANDING.md rules, BRIEF.md facts only, the app's look and the shared background, files limited to your own.

## Round 3 (2026-12-11, later)
- Product: the wide boxes are far too big for so little text. Three new proposals v10, v11, v12.
- Verify: still disliked (the giant "Admin key / None" ledger and the big address panel both). Two new: v10, v11.
- How it works: the "same note on both chains" boxes do not explain HOW it works. Two new that show the actual
  mechanism step by step, still minimal: v10, v11.
- Hero: two more proposals v10, v11 (the current v6 and v7 stay).
New variants are self-contained: they may reuse the app's classes and window.TacitAscii, but not d6/d7 helpers.
