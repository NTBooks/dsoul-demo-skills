#!/usr/bin/env node
/**
 * Convert one or more TSV files to a SQLite database. Each TSV becomes one
 * table. Creates the DB and tables from headers, streams each file line-by-line
 * and inserts in bulk INSERT chunks. Never loads whole files into memory.
 *
 * Usage (single file, backward compatible):
 *   node tsv-to-sqlite.js <tsvPath> [outDbPath] [tableName]
 *
 * Usage (multiple files):
 *   node tsv-to-sqlite.js [--out outDbPath] [--max-rows N] <tsvPath1> [tsvPath2 ...]
 *   With multiple TSVs, each table name is derived from the file basename.
 *   Default output: .dsoul/temp/import.db
 *   --max-rows N: stop importing after N rows per table (e.g. 10000000 for 10M cap).
 *
 * Append mode: If outDbPath already exists, the script opens that DB and adds
 * new tables (one per TSV). Run once per table if needed; second run use same
 * --out path to add another table.
 *
 * Output: absolute path to the created/updated DB file
 */

const fs = require('fs');
const path = require('path');
const readline = require('readline');

const skillRoot = path.join(__dirname, '..');
const dbModulePath = path.join(skillRoot, 'node_modules', 'sqlite3');
if (!fs.existsSync(path.join(dbModulePath, 'package.json'))) {
  process.stderr.write('Missing dependencies. Run: npm install --prefix .cursor/skills/tsv-to-sqlite\n');
  process.exit(1);
}
const sqlite3 = require(dbModulePath);

const TEMP_DIR = '.dsoul/temp';
// Rows per bulk INSERT; SQLite host param limit (e.g. 999) / numColumns caps this
const BATCH_SIZE = 500;
const BAR_WIDTH = 40;
// Cap line length so one huge line doesn't OOM (readline buffers the whole line in memory).
// 64KB accommodates MusicBrainz-style TSVs (e.g. artist rows ~2KB) and similar dumps.
const MAX_LINE_LENGTH = 65536;
const MAX_HEADER_LINE_LENGTH = 65536;
// Throttle progress so Cursor CLI / buffers don't flood (max once per second)
const PROGRESS_INTERVAL_MS = 1000;
const NO_PROGRESS = process.env.NO_PROGRESS === '1' || process.env.CI === 'true';
// When stderr is not a TTY (e.g. Cursor CLI, pipes), \r in-place updates garble; use newline mode.
const PROGRESS_IS_TTY = process.stderr.isTTY === true;
const PROGRESS_PCT_STEP = 5; // in non-TTY mode, only print when percentage advances by this much
const USE_COLOR = (process.stderr.isTTY === true || process.env.FORCE_COLOR === '1') && process.env.NO_COLOR == null;

const ANSI = {
  r: '\x1b[0m',
  dim: '\x1b[2m',
  bold: '\x1b[1m',
  cyan: '\x1b[36m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
};

function style(s, code) {
  return USE_COLOR ? code + s + ANSI.r : s;
}

/**
 * Count newlines in file from offset (data lines only, no header).
 * @param {string} absTsv - absolute path
 * @param {number} skipBytes - bytes to skip (header)
 * @returns {Promise<number>}
 */
function countDataLines(absTsv, skipBytes) {
  return new Promise((resolve, reject) => {
    const stream = fs.createReadStream(absTsv, {
      encoding: null,
      highWaterMark: 256 * 1024,
      autoClose: true,
      start: skipBytes,
    });
    let count = 0;
    stream.on('data', (chunk) => {
      for (let i = 0; i < chunk.length; i++) {
        if (chunk[i] === 10) count += 1;
      }
    });
    stream.on('end', () => resolve(count));
    stream.on('error', reject);
  });
}

// Fixed width so \r overwrites cleanly when TTY; when not TTY we print full lines.
const PROGRESS_LINE_WIDTH = 78;
const lastProgressPct = new Map();

function formatShortNum(n) {
  if (n >= 1e9) return (n / 1e9).toFixed(1) + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(1) + 'K';
  return String(n);
}

function buildProgressLine(pct, filled, tableName, totalRows, totalLines, useColor) {
  const barFilled = '='.repeat(filled);
  const barEmpty = ' '.repeat(BAR_WIDTH - filled);
  const rowStr = formatShortNum(totalRows);
  const totalStr = formatShortNum(totalLines);

  if (!useColor) {
    const bar = '[' + barFilled + barEmpty + ']';
    return `  ${tableName}: ${bar} ${pct}% (${rowStr} / ${totalStr} rows)`;
  }
  const a = ANSI;
  const bar = '[' + a.green + barFilled + a.r + a.dim + barEmpty + a.r + ']';
  return (
    '  ' + a.cyan + tableName + a.r + ': ' + bar + ' ' + a.bold + a.yellow + pct + '%' + a.r +
    a.dim + ' (' + rowStr + ' / ' + totalStr + ' rows)' + a.r
  );
}

function writeProgressBar(stderr, totalRows, totalLines, tableName) {
  if (NO_PROGRESS) return;
  const pct = totalLines > 0 ? Math.min(100, Math.round((totalRows / totalLines) * 100)) : 100;
  const filled = Math.round((pct / 100) * BAR_WIDTH);
  const msg = buildProgressLine(pct, filled, tableName, totalRows, totalLines, USE_COLOR);
  const plainLen = `  ${tableName}: [${'='.repeat(filled)}${' '.repeat(BAR_WIDTH - filled)}] ${pct}% (${formatShortNum(totalRows)} / ${formatShortNum(totalLines)} rows)`.length;
  const padded = msg + (USE_COLOR ? ANSI.r : '') + ' '.repeat(Math.max(0, PROGRESS_LINE_WIDTH - Math.min(plainLen, PROGRESS_LINE_WIDTH)));

  if (PROGRESS_IS_TTY) {
    stderr.write('\r' + padded);
    return;
  }
  // Non-TTY (Cursor CLI, redirected, CI): one line per update; only when pct steps by PROGRESS_PCT_STEP or 100%
  const last = lastProgressPct.get(tableName) ?? -1;
  if (pct >= 100 || pct - last >= PROGRESS_PCT_STEP) {
    lastProgressPct.set(tableName, pct);
    stderr.write((USE_COLOR ? msg + ANSI.r : msg.trimEnd()) + '\n');
    if (pct >= 100) lastProgressPct.delete(tableName);
  }
}

function parseArgs() {
  const raw = process.argv.slice(2);
  const args = [];
  let outDbPath = null;
  let maxRows = null;
  for (let i = 0; i < raw.length; i++) {
    if (raw[i] === '--out' && raw[i + 1]) {
      outDbPath = raw[i + 1];
      i += 1;
      continue;
    }
    if (raw[i] === '--max-rows' && raw[i + 1]) {
      const n = parseInt(raw[i + 1], 10);
      if (!Number.isFinite(n) || n < 1) {
        process.stderr.write('--max-rows must be a positive integer\n');
        process.exit(1);
      }
      maxRows = n;
      i += 1;
      continue;
    }
    args.push(raw[i]);
  }

  if (args.length === 0) {
    process.stderr.write(
      'Usage: node tsv-to-sqlite.js [--out outDbPath] [--max-rows N] <tsvPath1> [tsvPath2 ...]\n' +
      '   Or (single file): node tsv-to-sqlite.js <tsvPath> [outDbPath] [tableName]\n'
    );
    process.exit(1);
  }

  let tsvPaths;
  let tableNameOverride = null;
  if (outDbPath !== null) {
    tsvPaths = args;
  } else if (args.length === 1) {
    tsvPaths = [args[0]];
  } else if (args.length === 2) {
    tsvPaths = [args[0]];
    outDbPath = args[1];
  } else if (args.length === 3 && (args[1].endsWith('.db') || args[1].endsWith('.sqlite') || args[1].endsWith('.sqlite3'))) {
    tsvPaths = [args[0]];
    outDbPath = args[1];
    tableNameOverride = sanitizeTableName(args[2].trim() || 'data');
  } else {
    tsvPaths = args;
  }

  return {
    tsvPaths,
    outDbPath,
    tableNameOverride: tableNameOverride || null,
    maxRows,
  };
}

function sanitizeColumnName(raw, used) {
  let s = String(raw)
    .replace(/[^a-zA-Z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
  if (s === '' || /^\d/.test(s)) {
    s = 'col_' + s;
  }
  if (s === '') s = 'col';
  let base = s;
  let n = 1;
  while (used.has(s)) {
    s = base + '_' + (n++);
  }
  used.add(s);
  return s;
}

function sanitizeTableName(name) {
  let s = String(name)
    .replace(/[^a-zA-Z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
  if (s === '' || /^\d/.test(s)) s = 'data';
  if (s === '') s = 'data';
  return s;
}

function runDb(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

/**
 * Stream one TSV into a single table in an already-open db. Creates the table
 * and inserts rows in batches. Caller manages db lifecycle.
 * @param {object} db - open sqlite3.Database
 * @param {string} absTsv - absolute path to TSV file
 * @param {string} tableName - sanitized table name
 * @param {number|null} maxRows - stop after this many rows (null = no limit)
 * @returns {Promise<number>} total rows inserted
 */
async function convertOneFile(db, absTsv, tableName, maxRows = null) {
  const headerLine = await new Promise((resolve, reject) => {
    const stream = fs.createReadStream(absTsv, { encoding: 'utf8', autoClose: true });
    const rl = readline.createInterface({
      input: stream,
      crlfDelay: Infinity,
      maxLineLength: MAX_HEADER_LINE_LENGTH,
    });
    rl.once('line', (line) => {
      rl.close();
      resolve(line);
    });
    rl.once('error', reject);
    stream.once('error', reject);
  });

  const rawHeaders = headerLine.split('\t').map((h) => h.trim());
  const used = new Set();
  const columns = rawHeaders.map((h) => sanitizeColumnName(h, used));
  const quoted = columns.map((c) => '"' + c.replace(/"/g, '""') + '"').join(', ');
  const safeTable = tableName.replace(/"/g, '""');
  const createSql = `CREATE TABLE "${safeTable}" (${quoted})`;
  const numCols = columns.length;
  const effectiveBatchSize = Math.min(BATCH_SIZE, Math.floor(999 / numCols));
  if (effectiveBatchSize < 1) {
    throw new Error('Too many columns for bulk insert (SQLite param limit): ' + absTsv);
  }
  process.stderr.write(
    style('  batch size: ' + effectiveBatchSize + ' rows (999 params/statement ÷ ' + numCols + ' columns)\n', ANSI.dim)
  );
  const oneRowPlaceholder = '(' + columns.map(() => '?').join(',') + ')';

  const fileStat = fs.statSync(absTsv);
  const headerBuf = Buffer.alloc(Math.min(65536, fileStat.size));
  const fd = fs.openSync(absTsv, 'r');
  const n = fs.readSync(fd, headerBuf, 0, headerBuf.length, 0);
  fs.closeSync(fd);
  const firstNewline = headerBuf.indexOf(10, 0, n);
  const skipHeader = firstNewline >= 0 ? firstNewline + 1 : n;

  process.stderr.write(style('  counting data lines...\n', ANSI.dim));
  let totalLines = await countDataLines(absTsv, skipHeader);
  if (maxRows !== null && maxRows > 0) {
    totalLines = Math.min(totalLines, maxRows);
    process.stderr.write(style('  ' + totalLines.toLocaleString() + ' rows to import (capped at ' + maxRows.toLocaleString() + ')\n', ANSI.dim));
  } else {
    process.stderr.write(style('  ' + totalLines.toLocaleString() + ' rows to import\n', ANSI.dim));
  }

  await runDb(db, createSql);

  let batch = [];
  let totalRows = 0;
  let lastProgressTime = 0;
  let flushPromise = Promise.resolve();
  const flush = () => {
    if (batch.length === 0) return Promise.resolve();
    const rows = batch;
    batch = [];
    const valueClauses = Array(rows.length).fill(oneRowPlaceholder).join(',');
    const bulkSql = `INSERT INTO "${safeTable}" (${quoted}) VALUES ${valueClauses}`;
    const params = rows.flat();
    return runDb(db, 'BEGIN TRANSACTION')
      .then(() => runDb(db, bulkSql, params))
      .then(() => runDb(db, 'COMMIT'))
      .then(() => {
        totalRows += rows.length;
        const now = Date.now();
        if (now - lastProgressTime >= PROGRESS_INTERVAL_MS) {
          lastProgressTime = now;
          writeProgressBar(process.stderr, totalRows, totalLines, tableName);
        }
      });
  };

  const hitMaxRows = () => maxRows !== null && totalRows >= maxRows;

  const dataStream = fs.createReadStream(absTsv, {
    encoding: 'utf8',
    highWaterMark: 64 * 1024,
    autoClose: true,
    start: skipHeader,
  });
  const rl = readline.createInterface({
    input: dataStream,
    crlfDelay: Infinity,
    maxLineLength: MAX_LINE_LENGTH,
  });
  let streamClosed = false;

  await new Promise((resolve, reject) => {
    rl.on('line', (line) => {
      if (hitMaxRows()) return;
      const fields = line.split('\t');
      const row = columns.map((_, i) => (fields[i] !== undefined ? fields[i] : ''));
      batch.push(row);
      if (batch.length >= effectiveBatchSize) {
        rl.pause();
        flushPromise = flushPromise
          .then(() => flush())
          .then(() => {
            if (hitMaxRows()) {
              rl.close();
              return;
            }
            if (!streamClosed) rl.resume();
          })
          .catch(reject);
      }
    });
    rl.on('close', () => {
      streamClosed = true;
      flushPromise
        .then(() => flush())
        .then(() => {
          writeProgressBar(process.stderr, totalRows, totalLines, tableName);
          process.stderr.write('\n');
        })
        .then(resolve)
        .catch(reject);
    });
    rl.on('error', reject);
    dataStream.on('error', reject);
  });

  return totalRows;
}

async function convert(tsvPaths, outDbPath, tableNameOverride, maxRows = null) {
  const cwd = process.cwd();
  const resolved = tsvPaths.map((p) => (path.isAbsolute(p) ? p : path.join(cwd, p)));
  for (const absTsv of resolved) {
    if (!fs.existsSync(absTsv)) {
      throw new Error('TSV file not found: ' + absTsv);
    }
    const stat = fs.statSync(absTsv);
    if (!stat.isFile()) {
      throw new Error('Not a file: ' + absTsv);
    }
  }

  const firstBasename = path.basename(resolved[0], path.extname(resolved[0]));
  const singleFile = resolved.length === 1;
  let absDb;
  if (outDbPath) {
    absDb = path.isAbsolute(outDbPath) ? outDbPath : path.join(cwd, outDbPath);
  } else {
    absDb = singleFile
      ? path.join(cwd, TEMP_DIR, firstBasename + '.db')
      : path.join(cwd, TEMP_DIR, 'import.db');
  }
  absDb = path.normalize(absDb);
  ensureDir(path.dirname(absDb));
  const dbExists = fs.existsSync(absDb);
  if (dbExists) {
    process.stderr.write(style('Opening existing DB; adding new table(s).\n', ANSI.dim));
  }

  const db = new sqlite3.Database(absDb);
  await runDb(db, 'PRAGMA journal_mode = WAL');
  await runDb(db, 'PRAGMA synchronous = OFF');
  await runDb(db, 'PRAGMA cache_size = -65536');

  let totalRowsAll = 0;
  for (let i = 0; i < resolved.length; i++) {
    const absTsv = resolved[i];
    const tableName = singleFile && tableNameOverride
      ? tableNameOverride
      : (singleFile ? 'data' : sanitizeTableName(path.basename(absTsv, path.extname(absTsv)) || 'data'));
    process.stderr.write('Table ' + style('"' + tableName + '"', ANSI.cyan) + ' from ' + path.basename(absTsv) + '\n');
    const totalRows = await convertOneFile(db, absTsv, tableName, maxRows);
    totalRowsAll += totalRows;
    process.stderr.write(style('  Done. Rows: ' + totalRows.toLocaleString() + '\n', ANSI.green));
  }

  await runDb(db, 'PRAGMA synchronous = NORMAL');
  await new Promise((resolve, reject) => {
    db.close((err) => (err ? reject(err) : resolve()));
  });
  return { absDb, totalRows: totalRowsAll };
}

async function main() {
  const startMs = Date.now();
  const { tsvPaths, outDbPath, tableNameOverride, maxRows } = parseArgs();

  try {
    const { absDb, totalRows } = await convert(tsvPaths, outDbPath, tableNameOverride, maxRows);
    const elapsed = Date.now() - startMs;
    process.stderr.write(style('Done. Total rows across all tables: ' + totalRows.toLocaleString() + '\n', ANSI.bold + ANSI.green));
    process.stdout.write(path.resolve(absDb) + '\n');
    process.stdout.write('Execution time: ' + elapsed + ' ms\n');
  } catch (err) {
    process.stderr.write('Error: ' + (err.message || String(err)) + '\n');
    process.exit(1);
  }
}

main();
