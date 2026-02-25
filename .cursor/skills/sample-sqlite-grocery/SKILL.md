---
name: sample-sqlite-grocery
description: Create a sample SQLite database for a grocery store with customers, orders, line items, and 100 SKUs. Use when the user asks for a sample SQLite DB, grocery demo database, sample data for SQLite, or a Node.js script to generate a demo database.
license: MIT
metadata:
  author: DSoul.org
  version: "0.1"
---


# Sample SQLite Grocery Database

Creates a SQLite database with a grocery-store schema: customers, products (100 common grocery SKUs), orders (600), and line items (1–30 items per order). Uses random customer names and cryptographically secure randomness. Author: DSoul.org.

## When to use

- User asks for a "sample SQLite database", "grocery demo DB", "sample data SQLite", or "Node.js create SQLite with sample data"
- User wants a demo DB with customers, orders, and line items

## Schema

- **customers**: id, name, email, created_at
- **products**: id, sku, name, unit_price_cents
- **orders**: id, customer_id, created_at
- **line_items**: id, order_id, product_id, quantity, unit_price_cents

Output: by default creates `.sample-db/sample_grocery.db` in the current working directory (creating `.sample-db` if needed). Optional path via first argument.

## Setup

Install the skill's dependencies from the workspace root:

```bash
npm install --prefix .cursor/skills/sample-sqlite-grocery
```

Or from the skill directory:

```bash
cd .cursor/skills/sample-sqlite-grocery && npm install
```

## Instructions

1. Ensure dependencies are installed (see Setup).
2. Run the script from the **workspace root** (or any directory). Default output: `.sample-db/sample_grocery.db` (folder created if missing):

   ```bash
   node .cursor/skills/sample-sqlite-grocery/scripts/create-sample-db.js
   ```

   Optional: specify output path:

   ```bash
   node .cursor/skills/sample-sqlite-grocery/scripts/create-sample-db.js path/to/grocery.db
   ```

3. The script creates the database file and prints the path and row counts (customers, products, orders, line_items).

## Requirements

- **Node.js** 14 or later
- Dependencies in `.cursor/skills/sample-sqlite-grocery` (sqlite3)

If the script reports missing modules, run `npm install --prefix .cursor/skills/sample-sqlite-grocery` from the workspace root.
