# sqlite-query

Run SQL queries against any SQLite database in the project. Finds `.db`/`.sqlite`/`.sqlite3` files, loads schema, and executes one-shot queries returning JSON results.

**Version:** 0.1
**Author:** DSoul.org
**License:** MIT

## Setup

```bash
npm install --prefix .cursor/skills/sqlite-query
```

## Usage

Find databases:

```bash
node .cursor/skills/sqlite-query/scripts/query.js find
```

Load schema:

```bash
node .cursor/skills/sqlite-query/scripts/query.js schema <dbPath>
```

Run a query:

```bash
node .cursor/skills/sqlite-query/scripts/query.js run <dbPath> --sql "SELECT ..."
```

## Requirements

- Node.js 14+
- `sqlite3` (installed via `npm install`)
