---
name: tsv-to-sqlite
description: Convert Postgres dumps (or any TSV files) into a SQLite database queryable by the agent so Postgres does not need to be run. Each TSV becomes one table. Streams line-by-line, uses the first line as column names (sanitized for SQL), creates tables with TEXT columns, and batch-inserts rows. **Never open or read TSV files** (no read_file, cat, or loading)—they are often huge and will crash; only invoke the script with file path(s). Use when the user wants to import TSV(s) into SQLite, convert tab-separated data to a database, or load Postgres-style dumps for SQL querying without running Postgres.
license: MIT
metadata:
  author: DSoul.org
  version: "0.1"
---

> **DO NOT read or open the TSV files.** Do not use Read, read_file, or cat on TSV paths—they are often huge and will cause heap out of memory. Get paths from the user or from glob; then run the script with those paths only.

> **Recommended:** Add the rule [never-read-tsv-for-import](.cursor/rules/never-read-tsv-for-import.mdc) to your project’s `.cursor/rules/` so the agent never opens or reads TSV files when converting to SQLite (avoids OOM on large dumps).

# TSV to SQLite

Convert one or more tab-separated values files into a SQLite database. **Each TSV file becomes one table.** Creates the DB and tables from the first line (header) of each file, then streams each TSV line-by-line and inserts data in bulk INSERT chunks. **Each chunk is committed in its own transaction** (commit per batch), so rows become visible as they are imported and large imports avoid one giant transaction. Files are never loaded into memory; only one chunk of rows is held at a time. Column names are sanitized; all columns are TEXT.

## When to use

- User wants to **convert** **TSV(s)** to **SQLite**, **import** TSV into a database, or **load** tab-separated data for SQL queries
- User says "tsv to sqlite", "import TSV into SQLite", "convert multiple TSVs to db", or "load several TSV files as tables"

## Critical: do not open TSV files

**Never open, read, or load the TSV files**—even to "check" headers, "find" paths, or "inspect" content. Do not use `read_file`, `Read`, `cat`, or any tool that reads file contents on the TSV paths. TSV files are often huge; opening them can crash the environment. **Always** derive paths from the user's message or from listing directory/glob only; then invoke the script with those paths. The script streams line-by-line and does not require you to open the files.

## Instructions

1. **Do not load or read the TSV file(s)** (e.g. read_file, Read, cat, or loading into memory). Even if the user does not say "don't open them", never open TSV files—they are often huge and will crash. This skill exists to stream them line-by-line via the script. Invoke the script with the file path(s) only; get paths from the user or from directory/glob, not by reading the files.
2. **Parse** from the user: **one or more TSV file paths**, and optionally the **output DB path**, (for a single file) **table name**, and **--max-rows N** to cap rows per table (e.g. `10000000` for 10M).
3. **Install dependencies** (once) from workspace root:
   ```bash
   npm install --prefix .cursor/skills/tsv-to-sqlite
   ```
4. **Run from workspace root**:
   - **Single file (backward compatible):**
     ```bash
     node .cursor/skills/tsv-to-sqlite/scripts/tsv-to-sqlite.js <tsvPath> [outDbPath] [tableName]
     ```
   - **Multiple files:**
     ```bash
     node .cursor/skills/tsv-to-sqlite/scripts/tsv-to-sqlite.js [--out outDbPath] [--max-rows N] <tsvPath1> [tsvPath2 ...]
     ```
   - **tsvPath** – path to a TSV file (required). Multiple paths = multiple tables.
   - **outDbPath** – path for the SQLite file (optional). Single file default: `.dsoul/temp/<basename>.db`. Multiple files default: `.dsoul/temp/import.db`. With multiple files, use `--out outDbPath` before the TSV paths.
   - **--max-rows N** – optional. Stop importing after N rows **per table** (e.g. `10000000` for a 10M cap). Use when you want to limit DB size or stay under a chosen row limit.
   - **tableName** – only for single file: name of the table (optional). Default: `data`. With multiple files, each table name is derived from that file’s basename (e.g. `artists.tsv` → table `artists`).
5. **Append mode:** If **outDbPath** already exists, the script opens that DB and **adds** new tables (it does not replace the DB). To add another table later, run the import again with the same `--out` path and the additional TSV file(s). Example: first run `--out music.db artist.tsv`; second run `--out music.db track.tsv` to add the track table to the same DB.
6. The script creates (or updates) the DB file and prints its absolute path to stdout. Use that path for queries.

Paths may be absolute or relative to the current working directory. The first line of each TSV must be the header. Column names are sanitized (non-alphanumeric → underscore; leading digit → `col_` prefix).

## Requirements

- **Node.js** and **sqlite3** (npm install in the skill directory; see Setup).
- Run from project root so `.dsoul/temp` exists if using the default output path.

## Output

- **Success:** Creates the SQLite file (one DB, one table per TSV), prints its absolute path to stdout.
- **Errors:** Exits non-zero and writes to stderr (e.g. file not found, invalid TSV).

## Examples

| User says | Invoke |
|-----------|--------|
| "Convert data.tsv to SQLite" | `node .cursor/skills/tsv-to-sqlite/scripts/tsv-to-sqlite.js data.tsv` |
| "Import artists.tsv into artist.db as table artists" | `node .cursor/skills/tsv-to-sqlite/scripts/tsv-to-sqlite.js artists.tsv artist.db artists` |
| "TSV to SQLite, output to .dsoul/temp/foo.db" | `node .cursor/skills/tsv-to-sqlite/scripts/tsv-to-sqlite.js file.tsv .dsoul/temp/foo.db` |
| "Import artists.tsv and tracks.tsv into one SQLite DB" | `node .cursor/skills/tsv-to-sqlite/scripts/tsv-to-sqlite.js --out .dsoul/temp/music.db artists.tsv tracks.tsv` |
| "Convert three TSVs to import.db" | `node .cursor/skills/tsv-to-sqlite/scripts/tsv-to-sqlite.js --out import.db a.tsv b.tsv c.tsv` |
| "Cap at 10M rows per table" | `node .cursor/skills/tsv-to-sqlite/scripts/tsv-to-sqlite.js --out music.db --max-rows 10000000 artist.tsv track.tsv` |
| "Add track table to existing music.db" | `node .cursor/skills/tsv-to-sqlite/scripts/tsv-to-sqlite.js --out .dsoul/temp/music.db track.tsv` (run after creating music.db with artist.tsv) |

After running, use the printed DB path with the sqlite-query skill or any SQLite client.
