---
name: file-binary-search
description: Binary-search a large sorted text/TSV file by a key column (e.g. ID) without loading the file. Uses byte-range binary search and file-line-chunk with skip bytes to sample the line near the middle, then narrows until the row is found or missing. Use when the user needs to look up a row by ID in a huge sorted file (e.g. MusicBrainz artist dump), find a line by key, or do ID lookups in a large tab-separated file.
license: MIT
metadata:
  author: DSoul.org
  version: "0.1"
---


# File Binary Search

Find a single row in a large sorted file (e.g. by ID) using binary search over byte ranges. The file is not loaded into memory; at each step the script gets the first full line after a byte offset (using file-line-chunk with skip bytes), compares the key column to the search value, and narrows the range. When the range is small enough, a short linear scan from the low byte finishes the search.

## When to use

- User wants to **look up** a row by **ID** (or another key) in a huge sorted file
- User mentions "find artist by ID", "lookup ID in artist file", "binary search large file", "MusicBrainz artist lookup"
- File is too large to load; file is sorted by the search column (e.g. ID)

## Instructions

1. **Parse** from the user: the **file path** to the sorted file, the **key column** (1-based, usually 1 for ID), and the **search value** (e.g. artist ID). Optionally: a **name column** (1-based) to output only id and name; **chars per line** (default 130) for internal estimates.
2. **Run from workspace root** so file-line-chunk and `.dsoul/temp` are available:
   ```bash
   node .cursor/skills/file-binary-search/scripts/binary-search.js <filePath> <idColumn> <searchId> [nameColumn] [charsPerLine]
   ```
3. The script prints the matching line to stdout (or `id\tname` if `nameColumn` is given). If not found, exits non-zero and writes to stderr.

Paths may be absolute or relative. The file must be **sorted** by the key column (ascending). Key and search value are compared numerically if both look numeric, else as strings.

## Requirements

- **Node.js** (no extra deps). Uses `fs`, `path`, `readline`, and `child_process` to call file-line-chunk.
- Run from project root. file-line-chunk must be at `.cursor/skills/file-line-chunk/scripts/chunk.js`.
- File must be sorted by the column used as key (e.g. ID).

## Output

- **Found:** Prints the matching line (or the two columns if nameColumn given) to stdout.
- **Not found:** Exits non-zero and writes a message to stderr.

## Examples

| User says | Invoke |
|-----------|--------|
| "Find artist ID 1083 in MusicBrainz_dump/artist" | `node .cursor/skills/file-binary-search/scripts/binary-search.js MusicBrainz_dump/artist 1 1083` |
| "Lookup artist 1083 and get id and name (column 3)" | `node .cursor/skills/file-binary-search/scripts/binary-search.js MusicBrainz_dump/artist 1 1083 3` |
| "Binary search for ID 2621 in artist file" | `node .cursor/skills/file-binary-search/scripts/binary-search.js MusicBrainz_dump/artist 1 2621` |

After running, use the printed line (or pipe it) for further processing.
