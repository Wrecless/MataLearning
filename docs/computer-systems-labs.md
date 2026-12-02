# Computer Systems labs

Scope: Year 11 lessons 5 and 7. Add to the existing Computer Systems category without replacing CPU Fetch–Decode–Execute or changing saved IDs.

## Direction contract

**Thesis.** Run an experiment, read its result, and explain why it happened. The evidence changes with the pupil's action; the multiple-choice checkpoint alone cannot advance the lab.

**Own-world.** Retain the hub's dark green surfaces, white type and existing display face. Use monospace only for measurements. Green marks live paths and met targets; amber marks a wait, a limit or a retry. Text always repeats that meaning.

**Story.** Memory pupils cut power, follow a cache lookup, and bring a paged-out app back. CPU pupils spend credits and check the same build on two jobs before explaining what helped.

**First viewport.** Use the existing game shell, a compact ordered stage strip, a left-aligned task and an evidence board immediately below it. On wide screens, align evidence alongside the explanation. Stack at narrow widths in the same reading order. The signature is changed state on the board, not decorative animation.

**Form.** Code-led extension of the existing game shell. No redesign or concept roll.

**Finish.** Unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance. This extension uses existing design tokens and no raster assets.

## Teaching model

- **Main Memory Lab:** RAM and cache lose volatile contents; firmware in ROM and a saved file on storage persist. The cache has three simplified levels with one, two and four teaching slots. The paging model has two RAM slots and one page per app; a least-recently-used page is selected when RAM is full. The page file is on secondary storage and is not a replacement for saving a file.
- **CPU Upgrade Challenge:** classroom model, not a real hardware benchmark. Clock speed stands in for work per tick per usable core; a job cannot use more cores than it has independent workers. An LRU cache stores simulated blocks, and every RAM read adds a fixed cost. Compare jobs against the same baseline. The cores brief also compares the same clock and cache configuration with and without the additional cores; meeting the time target by clock speed alone is not enough. Prices, ticks and capacities are simulated teaching values.
- Progress and results remain browser-local. Replay resets the experiment, not completed-game or skill history. Neither game uses a timer or an account.
