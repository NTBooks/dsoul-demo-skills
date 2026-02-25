#!/usr/bin/env node
/**
 * Create a sample SQLite grocery database: customers, products (100 SKUs), orders (600), line items.
 * Usage: node create-sample-db.js [output.db]
 * Author: DSoul.org
 */

const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const skillRoot = path.join(__dirname, '..');
const dbModulePath = path.join(skillRoot, 'node_modules', 'sqlite3');
if (!fs.existsSync(path.join(dbModulePath, 'package.json'))) {
  process.stderr.write('Missing dependencies. Run: npm install --prefix .cursor/skills/sample-sqlite-grocery\n');
  process.exit(1);
}
const sqlite3 = require(dbModulePath);

const outPath = process.argv[2]
  ? path.resolve(process.cwd(), process.argv[2])
  : path.join(process.cwd(), '.sample-db', 'sample_grocery.db');

function runDb(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}

function allDb(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

function randomInt(min, max) {
  return crypto.randomInt(min, max + 1);
}

function pick(arr) {
  return arr[randomInt(0, arr.length - 1)];
}

const FIRST_NAMES = [
  'James', 'Mary', 'John', 'Patricia', 'Robert', 'Jennifer', 'Michael', 'Linda',
  'William', 'Elizabeth', 'David', 'Barbara', 'Richard', 'Susan', 'Joseph', 'Jessica',
  'Thomas', 'Sarah', 'Charles', 'Karen', 'Christopher', 'Lisa', 'Daniel', 'Nancy',
  'Matthew', 'Betty', 'Anthony', 'Margaret', 'Mark', 'Sandra', 'Donald', 'Ashley',
  'Steven', 'Kimberly', 'Paul', 'Emily', 'Andrew', 'Donna', 'Joshua', 'Michelle',
  'Kenneth', 'Carol', 'Kevin', 'Amanda', 'Brian', 'Dorothy', 'George', 'Melissa'
];

const LAST_NAMES = [
  'Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis',
  'Rodriguez', 'Martinez', 'Hernandez', 'Lopez', 'Gonzalez', 'Wilson', 'Anderson',
  'Thomas', 'Taylor', 'Moore', 'Jackson', 'Martin', 'Lee', 'Perez', 'Thompson',
  'White', 'Harris', 'Sanchez', 'Clark', 'Ramirez', 'Lewis', 'Robinson', 'Walker',
  'Young', 'Allen', 'King', 'Wright', 'Scott', 'Torres', 'Nguyen', 'Hill', 'Flores',
  'Green', 'Adams', 'Nelson', 'Baker', 'Hall', 'Rivera', 'Campbell', 'Mitchell'
];

const GROCERY_ITEMS = [
  { name: 'Whole Milk 1gal', price: 399 },
  { name: '2% Milk 1gal', price: 379 },
  { name: 'Organic Eggs 12ct', price: 549 },
  { name: 'Large Eggs 18ct', price: 429 },
  { name: 'Butter Salted 1lb', price: 499 },
  { name: 'Cheddar Cheese 8oz', price: 449 },
  { name: 'Cream Cheese 8oz', price: 329 },
  { name: 'Yogurt Plain 32oz', price: 399 },
  { name: 'Greek Yogurt 32oz', price: 549 },
  { name: 'Sour Cream 16oz', price: 279 },
  { name: 'Orange Juice 64oz', price: 499 },
  { name: 'Apple Juice 64oz', price: 429 },
  { name: 'Cranberry Juice 64oz', price: 549 },
  { name: 'Bread White Loaf', price: 249 },
  { name: 'Bread Whole Wheat', price: 299 },
  { name: 'Bagels Plain 6ct', price: 349 },
  { name: 'English Muffins 6ct', price: 329 },
  { name: 'Tortillas Flour 10ct', price: 299 },
  { name: 'Hamburger Buns 8ct', price: 279 },
  { name: 'Hot Dog Buns 8ct', price: 279 },
  { name: 'Chicken Breast 1lb', price: 499 },
  { name: 'Ground Beef 1lb', price: 599 },
  { name: 'Ground Turkey 1lb', price: 449 },
  { name: 'Pork Chops 1lb', price: 449 },
  { name: 'Bacon 12oz', price: 699 },
  { name: 'Salmon Fillet 1lb', price: 999 },
  { name: 'Tilapia Fillet 1lb', price: 549 },
  { name: 'Deli Ham 8oz', price: 449 },
  { name: 'Deli Turkey 8oz', price: 449 },
  { name: 'Bananas 1lb', price: 59 },
  { name: 'Apples Gala 1lb', price: 199 },
  { name: 'Oranges 1lb', price: 149 },
  { name: 'Strawberries 1lb', price: 399 },
  { name: 'Blueberries 6oz', price: 349 },
  { name: 'Grapes 1lb', price: 249 },
  { name: 'Lemons 1lb', price: 199 },
  { name: 'Avocados 1ct', price: 149 },
  { name: 'Broccoli 1lb', price: 199 },
  { name: 'Carrots 1lb', price: 99 },
  { name: 'Celery 1 bunch', price: 199 },
  { name: 'Spinach 10oz', price: 299 },
  { name: 'Romaine Lettuce', price: 249 },
  { name: 'Tomatoes 1lb', price: 249 },
  { name: 'Onions Yellow 1lb', price: 99 },
  { name: 'Potatoes 5lb', price: 299 },
  { name: 'Sweet Potatoes 1lb', price: 99 },
  { name: 'Green Beans 1lb', price: 249 },
  { name: 'Bell Peppers 1lb', price: 299 },
  { name: 'Cucumber', price: 99 },
  { name: 'Zucchini 1lb', price: 149 },
  { name: 'Garlic 3ct', price: 99 },
  { name: 'Ginger Root', price: 199 },
  { name: 'Rice Long Grain 2lb', price: 249 },
  { name: 'Rice Jasmine 2lb', price: 299 },
  { name: 'Pasta Spaghetti 1lb', price: 129 },
  { name: 'Pasta Penne 1lb', price: 129 },
  { name: 'Macaroni 1lb', price: 99 },
  { name: 'Oatmeal 18oz', price: 349 },
  { name: 'Cereal Corn Flakes', price: 399 },
  { name: 'Cereal Cheerios', price: 499 },
  { name: 'Granola 12oz', price: 449 },
  { name: 'Flour All-Purpose 5lb', price: 299 },
  { name: 'Sugar 4lb', price: 299 },
  { name: 'Brown Sugar 2lb', price: 299 },
  { name: 'Honey 16oz', price: 599 },
  { name: 'Maple Syrup 12oz', price: 799 },
  { name: 'Olive Oil 500ml', price: 799 },
  { name: 'Vegetable Oil 48oz', price: 499 },
  { name: 'Soy Sauce 10oz', price: 299 },
  { name: 'Ketchup 24oz', price: 299 },
  { name: 'Mustard 8oz', price: 199 },
  { name: 'Mayonnaise 30oz', price: 499 },
  { name: 'Peanut Butter 18oz', price: 449 },
  { name: 'Jelly Grape 18oz', price: 349 },
  { name: 'Salsa 16oz', price: 399 },
  { name: 'Pasta Sauce 24oz', price: 299 },
  { name: 'Chicken Broth 32oz', price: 299 },
  { name: 'Beef Broth 32oz', price: 299 },
  { name: 'Canned Tomatoes 28oz', price: 149 },
  { name: 'Canned Beans Black 15oz', price: 129 },
  { name: 'Canned Tuna 5oz', price: 149 },
  { name: 'Tomato Paste 6oz', price: 99 },
  { name: 'Coconut Milk 13oz', price: 199 },
  { name: 'Diced Green Chiles 4oz', price: 99 },
  { name: 'Pickles Dill 24oz', price: 349 },
  { name: 'Olives Sliced 6oz', price: 299 },
  { name: 'Crackers Saltine', price: 299 },
  { name: 'Crackers Graham', price: 349 },
  { name: 'Potato Chips', price: 399 },
  { name: 'Tortilla Chips', price: 399 },
  { name: 'Popcorn Kernels 1lb', price: 249 },
  { name: 'Almonds 8oz', price: 599 },
  { name: 'Raisins 15oz', price: 349 },
  { name: 'Dish Soap 24oz', price: 499 },
  { name: 'Sponge 3ct', price: 299 },
  { name: 'Paper Towels 6 roll', price: 899 },
  { name: 'Toilet Paper 12 roll', price: 1299 },
  { name: 'Trash Bags 13gal 20ct', price: 999 },
  { name: 'Laundry Detergent 50oz', price: 999 },
  { name: 'Fabric Softener 34oz', price: 499 },
  { name: 'Bar Soap 6ct', price: 449 },
  { name: 'Shampoo 12oz', price: 599 },
  { name: 'Conditioner 12oz', price: 599 },
  { name: 'Toothpaste', price: 399 },
  { name: 'Mouthwash 500ml', price: 499 },
  { name: 'Deodorant', price: 449 },
  { name: 'Hand Soap 12oz', price: 349 },
  { name: 'Lotion 16oz', price: 549 },
  { name: 'Frozen Pizza', price: 599 },
  { name: 'Frozen Vegetables 1lb', price: 199 },
  { name: 'Ice Cream 1.5qt', price: 499 },
  { name: 'Frozen Waffles 10ct', price: 349 },
  { name: 'Frozen Burritos 4ct', price: 399 },
  { name: 'Coffee Ground 12oz', price: 699 },
  { name: 'Tea Bags 20ct', price: 349 },
  { name: 'Bottled Water 24ct', price: 499 },
  { name: 'Soda 12pk', price: 599 },
  { name: 'Sparkling Water 12pk', price: 599 },
  { name: 'Sports Drink 6pk', price: 549 },
  { name: 'Beer 6pk', price: 899 },
  { name: 'Wine Bottle', price: 999 },
  { name: 'Chocolate Bar', price: 149 },
  { name: 'Cookies 1lb', price: 399 },
  { name: 'Granola Bars 6ct', price: 399 },
  { name: 'Candy Bag', price: 299 },
  { name: 'Gum Pack', price: 149 }
];

async function run() {
  const startMs = Date.now();
  const outDir = path.dirname(outPath);
  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true });
  }
  if (fs.existsSync(outPath)) {
    fs.unlinkSync(outPath);
  }

  const db = new sqlite3.Database(outPath);

  const exec = (sql) => new Promise((resolve, reject) => {
    db.exec(sql, (err) => (err ? reject(err) : resolve()));
  });

  await runDb(db, 'PRAGMA journal_mode = OFF');
  await runDb(db, 'PRAGMA synchronous = OFF');

  await exec(`
    CREATE TABLE customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sku TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      unit_price_cents INTEGER NOT NULL
    );
    CREATE TABLE orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL REFERENCES customers(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE line_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id),
      product_id INTEGER NOT NULL REFERENCES products(id),
      quantity INTEGER NOT NULL CHECK (quantity >= 1),
      unit_price_cents INTEGER NOT NULL
    );
    CREATE INDEX idx_orders_customer ON orders(customer_id);
    CREATE INDEX idx_line_items_order ON line_items(order_id);
    CREATE INDEX idx_line_items_product ON line_items(product_id);
  `);

  await runDb(db, 'BEGIN IMMEDIATE');

  const numCustomers = 280;
  const usedNames = new Set();
  for (let i = 0; i < numCustomers; i++) {
    let name;
    for (let j = 0; j < 50; j++) {
      name = `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`;
      if (!usedNames.has(name)) break;
    }
    usedNames.add(name);
    const email = name.toLowerCase().replace(/\s+/g, '.') + '@example.com';
    await runDb(db, 'INSERT INTO customers (name, email) VALUES (?, ?)', [name, email]);
  }

  for (let i = 0; i < GROCERY_ITEMS.length; i++) {
    const item = GROCERY_ITEMS[i];
    await runDb(db, 'INSERT INTO products (sku, name, unit_price_cents) VALUES (?, ?, ?)', [
      `SKU-${String(i + 1).padStart(4, '0')}`,
      item.name,
      item.price
    ]);
  }

  const numOrders = 600;
  const numProducts = GROCERY_ITEMS.length;
  const productPrices = GROCERY_ITEMS.map((p) => p.price);
  const baseDate = Date.UTC(2023, 0, 1);

  for (let o = 0; o < numOrders; o++) {
    const customerId = randomInt(1, numCustomers);
    const daysOffset = randomInt(0, 400);
    const created = new Date(baseDate + daysOffset * 24 * 60 * 60 * 1000).toISOString();
    const { lastID: orderId } = await runDb(db, 'INSERT INTO orders (customer_id, created_at) VALUES (?, ?)', [customerId, created]);
    const numLines = randomInt(1, 30);
    for (let l = 0; l < numLines; l++) {
      const productId = randomInt(1, numProducts);
      const quantity = randomInt(1, 5);
      const unitPrice = productPrices[productId - 1];
      await runDb(db, 'INSERT INTO line_items (order_id, product_id, quantity, unit_price_cents) VALUES (?, ?, ?, ?)', [orderId, productId, quantity, unitPrice]);
    }
  }

  await runDb(db, 'COMMIT');

  const [customersRow] = await allDb(db, 'SELECT COUNT(*) AS c FROM customers');
  const [productsRow] = await allDb(db, 'SELECT COUNT(*) AS c FROM products');
  const [ordersRow] = await allDb(db, 'SELECT COUNT(*) AS c FROM orders');
  const [lineItemsRow] = await allDb(db, 'SELECT COUNT(*) AS c FROM line_items');

  await new Promise((resolve, reject) => {
    db.close((err) => (err ? reject(err) : resolve()));
  });

  const elapsed = Date.now() - startMs;
  process.stdout.write(`Database written: ${outPath}\n`);
  process.stdout.write(`Customers: ${customersRow.c}, Products: ${productsRow.c}, Orders: ${ordersRow.c}, Line items: ${lineItemsRow.c}\n`);
  process.stdout.write('Execution time: ' + elapsed + ' ms\n');
}

run().catch((err) => {
  process.stderr.write(`Error: ${err.message}\n`);
  process.exit(1);
});
