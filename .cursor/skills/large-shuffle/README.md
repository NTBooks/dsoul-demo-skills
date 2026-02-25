# large-shuffle

Paginated shuffle over a virtual deck of 1..N indexes (up to 100 million) without materializing the full array. Uses a deterministic seed stored in `.dsoul/large_shuffle/seed.txt` so results are reproducible across runs.

**Version:** 0.1
**Author:** DSoul.org
**License:** MIT

## Overview

Returns a single page of shuffled indexes from a huge virtual deck. Chunk size and page size are derived automatically from N. The algorithm splits the range into piles, stripes across them, and shuffles each page with mulberry32 + splice.

## Usage

```bash
node .cursor/skills/large-shuffle/scripts/page.js <maxIndex> [pageIndex]
```

- `maxIndex` — total size of the virtual deck (1 to 100,000,000)
- `pageIndex` — 0-based page number (default: 0)

Output is a JSON array of 1-based indexes.

## Seed verification

```bash
node .cursor/skills/large-shuffle/scripts/test.js
```

Shuffles 1..1000 and checks for duplicates and uniform distribution.

## Requirements

- Node.js 14+
- No npm dependencies
