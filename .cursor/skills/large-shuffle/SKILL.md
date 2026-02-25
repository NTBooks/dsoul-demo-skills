---
name: large-shuffle
description: Return a page of shuffled indexes from a virtual deck 1..N (up to 100M) without storing the full deck. Chunk and page sizes are derived from N. Uses a persistent seed in .dsoul/large_shuffle/seed.txt. Use when the user asks for a random page from a huge shuffled set, paginated shuffle, or indexes between 1 and X from a shuffled deck.
license: MIT
metadata:
  author: DSoul.org
  version: "0.1"
---

# Large Shuffle (virtual shuffled deck)

**Accuracy of results is the top priority.** This is a numeric/computational skill: the output must be a correct permutation (no duplicates, no missing indexes), and the order of the returned array must be preserved when combining with other skills. Do not approximate, reorder, or duplicate values when presenting.

Simulate a shuffled dataset of indexes 1 to N (up to 100 million) without materializing the full array. Chunk size and page size are **calculated from the total set size N**, not user-supplied.

## Algorithm

1. **Chunks (piles):** The set 1..N is divided into piles of fixed size **PILESIZE** (10,000). Number of piles = `ceil(N / PILESIZE)`.
2. **Stripes:** Each pile is divided into stripes. Stripe size = `floor(PILESIZE / floor(N / PILESIZE))` so that the number of stripes matches the number of full piles. That determines how many pages there are and how many items per page.
3. **Ordered data per page:** One page = one stripe index across all piles. For page K we take stripe K from pile 0, stripe K from pile 1, … and concatenate those ranges (ordered 1, 2, 3, … within the stripe).
4. **Shuffle:** That page’s ordered list is shuffled with **mulberry32** and splice (deterministic given the seed). No full deck is ever stored.

A cryptographically random seed in `.dsoul/large_shuffle/seed.txt` makes the order deterministic until the user removes the file.

## When to use

- User wants a **page** of results from a shuffled range (e.g. "indexes between 1 and 10 million", "a page from a shuffled deck")
- User needs randomized pagination over a very large virtual set
- User mentions "large shuffle", "shuffled deck", "random page" in the context of huge N
- User asks to **verify their seed** or validate the shuffle: run the seed verification test (see below).

## Instructions

1. **Parse** from the user: max index N (1 to 100_000_000), optional page number (0-based, default 0). Page size and page count are derived from N.
2. **Run from workspace root** so the script can read/write `.dsoul/large_shuffle/seed.txt`:
   ```bash
   node .cursor/skills/large-shuffle/scripts/page.js <maxIndex> [pageIndex]
   ```
3. **Return** the printed list of indexes to the user (JSON array of 1-based indexes for that page).

On first run the script creates `.dsoul/large_shuffle/` and writes a new seed; later runs reuse it. To get a new shuffle, the user removes `seed.txt`.

## Intermediate and output files

When this skill is used in a workflow that creates **intermediate code files** (e.g. a script that combines shuffle + query) or writes **result output to a file**, put those files in **`.dsoul/temp`**. Create the directory if it doesn’t exist (e.g. `mkdir -p .dsoul/temp` or the equivalent in your script).

## Requirements

- **Node.js** (no extra deps). Run from project root so `.dsoul` is at the root.
- Max N is 100 million. Page index must be a non-negative integer.

## Examples

| User says | Invoke |
|-----------|--------|
| "Give me a page of indexes from 1 to 1 million" | `node .cursor/skills/large-shuffle/scripts/page.js 1000000` |
| "Page 5 of the shuffled deck 1 to 10 million" | `node .cursor/skills/large-shuffle/scripts/page.js 10000000 5` |
| "First page from shuffled 1 to 100 million" | `node .cursor/skills/large-shuffle/scripts/page.js 100000000 0` |

Output is a JSON array of 1-based indexes (e.g. `[48291, 3, 1002, ...]`). Print or format that list for the user; the skill may be extended later to return more than indexes. **Each page is a permutation:** no duplicate indexes. The **order** of the array is the shuffle order—preserve it when combining with other skills.

## Combining with a database (e.g. sqlite-query)

When the user wants a **page of shuffled records** (e.g. "100 shuffled Pokémon from IDs 1–600"):

1. Run page.js to get a page of indexes; take the first N IDs if they asked for N items (e.g. slice the JSON array to length N).
2. Query the DB with `WHERE id IN (id1, id2, ...)` using those IDs. The DB may return rows in a different order (e.g. by id).
3. **Preserve shuffle order:** Reorder the query result to match the order of your ID list. Build a map `id → row`, then for each ID in the list (in order), output that row. Do not rely on the query’s row order.
4. **When presenting:** Output **exactly one row per position** (1 to N) in that order. When building a table or list, iterate over the ordered list once and emit one line/row per position—never duplicate or reuse a row in different positions.

This avoids duplicate or out-of-order rows in the final output.

## Verify seed

When the user asks to **verify their seed**, **validate the shuffle**, or **test the shuffle**:

1. **Run from workspace root:**
   ```bash
   node .cursor/skills/large-shuffle/scripts/test.js
   ```
2. The test shuffles 1..1000 using the same large-shuffle skill (same seed and algorithm), then checks:
   - **No duplicates:** exactly 1000 unique values, all in 1..1000
   - **Uniform distribution:** chi-square test on 10 deciles (expected 100 per bin); pass if consistent with uniform (chi² below critical value)
3. **Return** the test output to the user (exit code 0 = pass, 1 = fail).
