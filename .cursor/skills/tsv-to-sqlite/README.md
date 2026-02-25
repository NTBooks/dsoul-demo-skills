# tsv-to-sqlite

Convert one or more TSV files into a SQLite database. Each TSV becomes one table. Streams line-by-line so arbitrarily large files (e.g. MusicBrainz dumps) work without loading into memory.

**Version:** 0.1
**Author:** DSoul.org
**License:** MIT

## Overview

Reads the first line of each TSV as column headers, creates tables with TEXT columns, and batch-inserts rows with per-batch commits. Append mode lets you add tables to an existing database on subsequent runs.

## Setup

```bash
npm install --prefix .cursor/skills/tsv-to-sqlite
```

## Usage

Single file:

```bash
node .cursor/skills/tsv-to-sqlite/scripts/tsv-to-sqlite.js <tsvPath> [outDbPath] [tableName]
```

Multiple files:

```bash
node .cursor/skills/tsv-to-sqlite/scripts/tsv-to-sqlite.js [--out outDbPath] [--max-rows N] <tsv1> [tsv2 ...]
```

## Requirements

- Node.js 14+
- `sqlite3` (installed via `npm install`)
