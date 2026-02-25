# file-binary-search

Binary-search a large sorted text/TSV file by a key column without loading the file into memory. Uses byte-range binary search with `file-line-chunk` to sample lines.

**Version:** 0.1
**Author:** DSoul.org
**License:** MIT

## Usage

```bash
node .cursor/skills/file-binary-search/scripts/binary-search.js <filePath> <keyColumn> <searchValue> [nameColumn] [charsPerLine]
```

- `keyColumn` — 1-based column index to search on
- `searchValue` — the value to find
- `nameColumn` — optional 1-based column to include in output
- `charsPerLine` — estimated average line length (default: 130)

Prints the matching line to stdout. Exits non-zero if not found.

## Requirements

- Node.js 14+
- `file-line-chunk` skill must be present at `.cursor/skills/file-line-chunk/`
- No npm dependencies
