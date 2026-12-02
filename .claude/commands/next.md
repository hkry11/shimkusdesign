---
description: Start the next item in the STATUS.md work queue
argument-hint: "[item id, e.g. N-4]"
---

Read `CLAUDE.md` and `STATUS.md` (including "Notes for new sessions") before anything else.

Pick the work item: $ARGUMENTS if given, otherwise the first open row in "Next up (work queue)".

1. Check its gate. If the gate is not met, or it needs a decision or detail from the owner
   (registrar, design, what to change in the nav), ask for exactly that and stop.
2. Say in two or three lines what you will do and what "done" means for this item.
3. Do the work following the repo rules: features in their own files under
   `site/assets/portfolio/features/`, registered in `mirror.config.json` > `features`,
   applied with `npm run features`; never hand-edit captured pages; no comments unless a block
   is complex; no em dashes or emojis.
4. Verify: `npm run check`, and `npm run compare` (or `--route /x`), and report pixel, text and
   font results.
5. Update STATUS.md in the same commit: tick the item, add a change log row, and move the next
   item to the top of the queue if needed.
6. Commit with a plain message under the owner's git identity, with no attribution lines,
   and push to the working branch.
