# tsv-extract

Extract selected columns from a large TSV file via streaming. Writes a deduplicated TSV to `.dsoul/temp` containing only the requested columns.

**Version:** 0.1
**Author:** DSoul.org
**License:** MIT

## Overview

Streams the input line-by-line, keeps only the specified columns (1-based), skips consecutive duplicates during reading, and uses a Set for full deduplication of the extracted rows.

## Usage

```bash
node .cursor/skills/tsv-extract/scripts/extract.js <filePath> <col1> [col2 ...]
```

Output is written to `.dsoul/temp/<basename>_cols_<col1>-<col2>-....tsv`.

## Requirements

- Node.js 14+
- No npm dependencies
