---
name: tsv-extract
description: Extract selected columns from a large TSV file via streaming; writes a TSV to .dsoul/temp with only those columns and removes all duplicate rows (consecutive skip plus full dedupe via Set). Use when the user wants to pull specific columns from a huge TSV, reduce a big tab-separated file to fewer columns, or dedupe TSV data by selected fields.
license: MIT
metadata:
  author: DSoul.org
  version: "0.1"
---


# TSV Extract (large files)

Stream a TSV file line-by-line, keep only requested columns, and remove duplicates: first skip consecutive duplicates while reading, then use a Set so any row that appears again later is also dropped. Writes the result as a TSV under `.dsoul/temp`.

## When to use

- User wants to **extract** specific **columns** from a large TSV
- User says "columns 1 3 5", "only these columns", "reduce TSV to columns X Y Z"
- User wants to **drop duplicates** on the extracted row (data is in order; duplicate = same as previous row)
- Source file is too large to load into memory

## Instructions

1. **Parse** from the user: the **file path** to the TSV, and the **column numbers** to keep (1-based, e.g. `1 3 7` or `1,3,7`).
2. **Run from workspace root** so `.dsoul/temp` is available:
   ```bash
   node .cursor/skills/tsv-extract/scripts/extract.js <filePath> <col1> [col2 ...]
   ```
   Example: `node .cursor/skills/tsv-extract/scripts/extract.js data.tsv 1 3 7`
3. The script writes to `.dsoul/temp/<basename>_cols_<col1>-<col2>-....tsv` and prints that path. Use it for further work.

Paths may be absolute or relative. Columns are **1-based**. Duplicates are removed in two ways: consecutive duplicates are skipped while streaming, and a Set tracks all seen rows so any later occurrence of the same extracted row is also skipped. Header row is included once and not counted for duplicates.

## Requirements

- **Node.js** (no extra deps). Uses `fs`, `path`, and `readline`.
- Run from project root so `.dsoul/temp` exists or can be created.
- Source is read and written in a streaming fashion; memory holds one line at a time plus a Set of all seen extracted rows (for full dedupe).

## Output

- **Success:** Creates `.dsoul/temp/<basename>_cols_<col1>-<col2>-....tsv` and prints its absolute path.
- **Errors:** Exits non-zero and writes to stderr (e.g. file not found, no columns given).

## Examples

| User says | Invoke |
|-----------|--------|
| "Extract columns 1, 3, 7 from big.tsv" | `node .cursor/skills/tsv-extract/scripts/extract.js big.tsv 1 3 7` |
| "From track.tsv keep only columns 2 and 6, skip duplicates" | `node .cursor/skills/tsv-extract/scripts/extract.js track.tsv 2 6` |
| "Reduce huge.tsv to column 1" | `node .cursor/skills/tsv-extract/scripts/extract.js huge.tsv 1` |

After running, use the printed temp file path for downstream steps.
