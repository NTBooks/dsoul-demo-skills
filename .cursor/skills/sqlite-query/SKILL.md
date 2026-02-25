---
name: sqlite-query
description: Answer questions about data in a project's SQLite database by running real SQL. Finds .db/.sqlite/.sqlite3 files, optionally prompts user when multiple exist, loads schema once, then runs one-shot queries and returns only verifiable results. Use when the user asks about "my database", "data in the DB", "count orders", "top customers", or any question about SQLite data that should be answered from actual queries.
license: MIT
metadata:
  author: DSoul.org
  version: "0.1"
---


# SQLite Query (Answer from DB)

**Accuracy of results is the top priority.** This is a numeric/computational skill: report only what the query actually returns; do not invent, round, or approximate numbers. Run the query and base the answer solely on the returned `rows`—never on schema alone or guesswork.

Use this skill to answer questions about data in a SQLite database using real SQL. The agent finds DB files in the project, gets the schema once (into context), then for each user question composes and runs a single query. The database is opened only for the duration of each command and then closed. Answers are based solely on query results to avoid data inaccuracy. Works with any SQLite database, not just a specific demo schema.

## When to use

- User refers to "my database", "the DB", "this project's SQLite", or asks questions about data that should be verified (e.g. "count customer orders over $50", "identify top 10 customers", "how many products?", "total revenue by month").
- User wants accurate, query-backed answers rather than guesses or schema-only descriptions.

## Setup

Install dependencies from the workspace root:

```bash
npm install --prefix .cursor/skills/sqlite-query
```

Or from the skill directory: `cd .cursor/skills/sqlite-query && npm install`

All commands below are run from the **workspace root**. Script path: `.cursor/skills/sqlite-query/scripts/query.js`.

## Workflow

### 1. Find database file(s)

Run:

```bash
node .cursor/skills/sqlite-query/scripts/query.js find
```

Output is JSON: `{"dbFiles":["path/to/a.db","path/to/b.sqlite"]}`. The script searches from the current working directory and skips `node_modules` and `.git`.

- **No DBs found**: Tell the user no SQLite database was found and suggest creating one or providing a path.
- **One DB**: Use that path for the next steps.
- **More than one DB**: List the paths and ask the user which database to use (e.g. "I found: `foo.db`, `data/bar.sqlite`. Which one should I use for your question?"). Do not assume; get a clear choice.

### 2. Load schema into context (once per DB)

After the DB path is known, run:

```bash
node .cursor/skills/sqlite-query/scripts/query.js schema <dbPath>
```

Output is JSON: `{"schema":"CREATE TABLE ...;\n\nCREATE TABLE ..."}`. **Keep this schema in context** so you can compose correct SQL for the user's questions. Use relative paths from project root (e.g. `.sample-db/sample_grocery.db`) so the script finds the file.

### 3. Answer each question with a single query

For each user question:

1. Translate the question into one (or more, if needed) SQL statement(s) using the schema.
2. Run **one command per query** so the DB is opened, the query runs, and the DB is closed:

   ```bash
   node .cursor/skills/sqlite-query/scripts/query.js run <dbPath> --sql "SELECT ..."
   ```

   For complex SQL (many quotes or newlines), write the SQL to a file under **`.dsoul/temp`** (create `.dsoul/temp` if it doesn’t exist) and run:

   ```bash
   node .cursor/skills/sqlite-query/scripts/query.js run <dbPath> < .dsoul/temp/query.sql
   ```

3. Output is JSON: `{"rows":[{...},{...}]}`. Format the result clearly for the user and **answer only from this data**; do not invent numbers or rows.

**Order of results:** `WHERE id IN (...)` does not guarantee result order. To return rows in a specific order (e.g. the order of the IN list, such as shuffle order from large-shuffle), either reorder the `rows` array after the query to match the ID list, or use `ORDER BY CASE id WHEN ? THEN 0 WHEN ? THEN 1 ... END`. When combining with large-shuffle, always reorder rows to match the shuffle ID list before presenting, and present exactly one row per position (no duplicate rows).

Use the actual column and table names from the schema. Prefer a single query (e.g. `COUNT`, `SUM`, `ORDER BY ... LIMIT 10`, `GROUP BY`) so the answer is verifiable in one run.

**Intermediate and output files:** Any temporary SQL files or result files written to disk (e.g. when combining with other skills) should go in **`.dsoul/temp`**. Create `.dsoul/temp` if it doesn’t exist.

## Examples

- **"Count customer orders over $50"**  
  Schema has `orders` and something like `order_total` or a join to `line_items` with `quantity * unit_price`. Compose e.g. `SELECT COUNT(*) FROM orders WHERE ...` or a join with `HAVING SUM(...) > 5000` (if amounts are in cents), run it, report the number.

- **"Identify my top 10 customers"**  
  Compose a query that ranks customers (e.g. by order count or total spent), `ORDER BY ... DESC LIMIT 10`, run it, list the result.

- **"How many products do we have?"**  
  `SELECT COUNT(*) FROM products` (or the actual table name from schema), run, report the number.

Always run the query and base the reply on the returned `rows`; do not answer from schema alone.

## Requirements

- Node.js 14+
- Dependency: `sqlite3` in `.cursor/skills/sqlite-query`

If the script reports missing modules, run `npm install --prefix .cursor/skills/sqlite-query` from the workspace root.
