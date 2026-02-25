#!/usr/bin/env node
/**
 * Find SQLite DBs in the project, get schema, or run a single query. DB is opened,
 * the operation runs, then closed (one-shot, no long-lived connection).
 * Usage:
 *   node query.js find
 *   node query.js schema <dbPath>
 *   node query.js run <dbPath> [--sql "SELECT ..."]
 *     If --sql is omitted, SQL is read from stdin.
 * Author: DSoul.org
 */

const path = require('path');
const fs = require('fs');

const skillRoot = path.join(__dirname, '..');
const dbModulePath = path.join(skillRoot, 'node_modules', 'sqlite3');
if (!fs.existsSync(path.join(dbModulePath, 'package.json'))) {
  process.stderr.write('Missing dependencies. Run: npm install --prefix .cursor/skills/sqlite-query\n');
  process.exit(1);
}
const sqlite3 = require(dbModulePath);

const projectRoot = process.cwd();
const DB_EXT = ['.db', '.sqlite', '.sqlite3'];

function allDb(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

function openDb(dbPath) {
  return new Promise((resolve, reject) => {
    const db = new sqlite3.Database(dbPath, sqlite3.OPEN_READONLY, (err) => {
      if (err) reject(err);
      else resolve(db);
    });
  });
}

function closeDb(db) {
  return new Promise((resolve, reject) => {
    db.close((err) => {
      if (err) reject(err);
      else resolve();
    });
  });
}

function walkForDbFiles(dir, acc, seen) {
  if (!fs.existsSync(dir)) return;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const ent of entries) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (ent.name === 'node_modules' || ent.name === '.git') continue;
      walkForDbFiles(full, acc, seen);
    } else {
      const ext = path.extname(ent.name).toLowerCase();
      if (DB_EXT.includes(ext)) {
        const norm = path.normalize(full);
        if (!seen.has(norm)) {
          seen.add(norm);
          acc.push(path.relative(projectRoot, full));
        }
      }
    }
  }
}

function find(startMs) {
  const acc = [];
  const seen = new Set();
  walkForDbFiles(projectRoot, acc, seen);
  acc.sort();
  process.stdout.write(JSON.stringify({ dbFiles: acc }) + '\n');
  process.stdout.write('Execution time: ' + (Date.now() - startMs) + ' ms\n');
}

async function getSchema(dbPath, startMs) {
  const resolved = path.isAbsolute(dbPath) ? dbPath : path.join(projectRoot, dbPath);
  if (!fs.existsSync(resolved)) {
    process.stderr.write(`Database not found: ${resolved}\n`);
    process.exit(1);
  }
  const db = await openDb(resolved);
  try {
    const rows = await allDb(db, "SELECT type, name, sql FROM sqlite_master WHERE sql IS NOT NULL AND type IN ('table','view') ORDER BY type, name");
    const schema = rows.map((r) => r.sql).filter(Boolean).join(';\n\n');
    process.stdout.write(JSON.stringify({ schema }) + '\n');
    process.stdout.write('Execution time: ' + (Date.now() - startMs) + ' ms\n');
  } finally {
    await closeDb(db);
  }
}

async function runQuery(dbPath, sql, startMs) {
  const resolved = path.isAbsolute(dbPath) ? dbPath : path.join(projectRoot, dbPath);
  if (!fs.existsSync(resolved)) {
    process.stderr.write(`Database not found: ${resolved}\n`);
    process.exit(1);
  }
  if (!sql || !sql.trim()) {
    process.stderr.write('No SQL provided. Use --sql "SELECT ..." or pipe SQL to stdin.\n');
    process.exit(1);
  }
  const db = await openDb(resolved);
  try {
    const rows = await allDb(db, sql);
    process.stdout.write(JSON.stringify({ rows }) + '\n');
    process.stdout.write('Execution time: ' + (Date.now() - startMs) + ' ms\n');
  } catch (err) {
    process.stderr.write(`Query error: ${err.message}\n`);
    process.exit(1);
  } finally {
    await closeDb(db);
  }
}

function readStdin() {
  return new Promise((resolve) => {
    const chunks = [];
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (chunk) => chunks.push(chunk));
    process.stdin.on('end', () => resolve(chunks.join('').trim()));
  });
}

async function main() {
  const startMs = Date.now();
  const args = process.argv.slice(2);
  const cmd = args[0];

  if (cmd === 'find') {
    find(startMs);
    return;
  }

  if (cmd === 'schema') {
    const dbPath = args[1];
    if (!dbPath) {
      process.stderr.write('Usage: node query.js schema <dbPath>\n');
      process.exit(1);
    }
    await getSchema(dbPath, startMs);
    return;
  }

  if (cmd === 'run') {
    const dbPath = args[1];
    if (!dbPath) {
      process.stderr.write('Usage: node query.js run <dbPath> [--sql "SELECT ..."]\n');
      process.exit(1);
    }
    const sqlIndex = args.indexOf('--sql');
    let sql;
    if (sqlIndex !== -1 && args[sqlIndex + 1] !== undefined) {
      sql = args[sqlIndex + 1];
    } else {
      sql = await readStdin();
    }
    await runQuery(dbPath, sql, startMs);
    return;
  }

  process.stderr.write('Usage: find | schema <dbPath> | run <dbPath> [--sql "SELECT ..."]\n');
  process.exit(1);
}

main().catch((err) => {
  process.stderr.write(`Error: ${err.message}\n`);
  process.exit(1);
});
