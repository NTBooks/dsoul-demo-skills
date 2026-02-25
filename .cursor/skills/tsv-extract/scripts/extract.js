#!/usr/bin/env node
/**
 * Extract selected columns from a large TSV file; stream line-by-line,
 * skip consecutive duplicates during read, then post-process to remove
 * any remaining duplicate rows (full dedupe). Writes result to
 * .dsoul/temp/<basename>_cols_<col1>-<col2>-....tsv
 *
 * Usage: node extract.js <filePath> <col1> [col2 ...]
 *   filePath - path to TSV (absolute or relative to cwd)
 *   colN     - 1-based column numbers, e.g. 1 3 7 or 1,3,7
 * Output: absolute path to the generated TSV in .dsoul/temp
 */

const fs = require('fs');
const path = require('path');
const readline = require('readline');

const TEMP_DIR = '.dsoul/temp';

function parseArgs() {
  const filePath = process.argv[2];
  const colArgs = process.argv.slice(3);
  if (!filePath || colArgs.length === 0) {
    process.stderr.write('Usage: node extract.js <filePath> <col1> [col2 ...]\n');
    process.exit(1);
  }
  const cols = [];
  for (const arg of colArgs) {
    for (const part of arg.split(',')) {
      const n = parseInt(part.trim(), 10);
      if (Number.isNaN(n) || n < 1) {
        process.stderr.write('Error: column numbers must be positive integers\n');
        process.exit(1);
      }
      cols.push(n);
    }
  }
  if (cols.length === 0) {
    process.stderr.write('Error: at least one column number required\n');
    process.exit(1);
  }
  return { filePath, cols: [...new Set(cols)].sort((a, b) => a - b) };
}

function ensureTempDir(rootDir) {
  const dir = path.join(rootDir, TEMP_DIR);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

function outPath(rootDir, filePath, cols) {
  const name = path.basename(filePath, path.extname(filePath)) || 'tsv';
  const suffix = path.extname(filePath) ? path.extname(filePath) : '.tsv';
  const filename = name + '_cols_' + cols.join('-') + suffix;
  return path.join(ensureTempDir(rootDir), filename);
}

function pickFields(line, cols) {
  const fields = line.split('\t');
  return cols.map((c) => (fields[c - 1] !== undefined ? fields[c - 1] : '')).join('\t');
}

async function extract(absFilePath, cols, outFilePath) {
  const stream = fs.createReadStream(absFilePath, {
    encoding: 'utf8',
    highWaterMark: 64 * 1024,
    autoClose: true,
  });

  const wstream = fs.createWriteStream(outFilePath, { encoding: 'utf8', flags: 'w' });

  const rl = readline.createInterface({ input: stream, crlfDelay: Infinity });

  let first = true;
  let previous = null;
  const seen = new Set();

  await new Promise((resolve, reject) => {
    rl.on('line', (line) => {
      const extracted = pickFields(line, cols);
      if (first) {
        first = false;
        previous = extracted;
        if (!wstream.write(extracted + '\n')) rl.pause();
        return;
      }
      if (extracted === previous) return;
      previous = extracted;
      if (seen.has(extracted)) return;
      seen.add(extracted);
      if (!wstream.write(extracted + '\n')) rl.pause();
    });
    wstream.on('drain', () => rl.resume());
    rl.on('close', () => {
      wstream.end();
    });
    wstream.on('finish', resolve);
    wstream.on('error', reject);
    rl.on('error', reject);
    stream.on('error', reject);
  });
}

async function main() {
  const startMs = Date.now();
  const rootDir = process.cwd();
  const { filePath, cols } = parseArgs();

  const absFilePath = path.isAbsolute(filePath) ? filePath : path.join(rootDir, filePath);
  if (!fs.existsSync(absFilePath)) {
    process.stderr.write('Error: file not found: ' + absFilePath + '\n');
    process.exit(1);
  }

  const stat = fs.statSync(absFilePath);
  if (!stat.isFile()) {
    process.stderr.write('Error: not a file: ' + absFilePath + '\n');
    process.exit(1);
  }

  const outFilePath = outPath(rootDir, absFilePath, cols);

  try {
    await extract(absFilePath, cols, outFilePath);
    const elapsed = Date.now() - startMs;
    process.stdout.write(path.resolve(outFilePath) + '\n');
    process.stdout.write('Execution time: ' + elapsed + ' ms\n');
  } catch (err) {
    process.stderr.write('Error: ' + (err.message || String(err)) + '\n');
    process.exit(1);
  }
}

main();
