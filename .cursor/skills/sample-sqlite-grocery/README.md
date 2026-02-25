# sample-sqlite-grocery

Create a sample SQLite database with a grocery store schema: customers, products (100 SKUs), orders (600), and line items.

**Version:** 0.1
**Author:** DSoul.org
**License:** MIT

## Setup

```bash
npm install --prefix .cursor/skills/sample-sqlite-grocery
```

## Usage

```bash
node .cursor/skills/sample-sqlite-grocery/scripts/create-sample-db.js [outputPath]
```

Default output: `.sample-db/sample_grocery.db`

## Schema

- **customers** — id, name, email, created_at
- **products** — id, sku, name, unit_price_cents
- **orders** — id, customer_id, created_at
- **line_items** — id, order_id, product_id, quantity, unit_price_cents

## Requirements

- Node.js 14+
- `sqlite3` (installed via `npm install`)
