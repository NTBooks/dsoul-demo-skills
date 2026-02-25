#!/usr/bin/env node
/**
 * Binary-search a large sorted file by a key column (e.g. ID). Uses byte-range
 * binary search: at each step get the first full line after byte mid via
 * file-line-chunk with skipBytes, compare key to search value, narrow range.
 * When range is small, linear scan from low byte. Prints matching line to stdout.
 *
 * Usage: node binary-search.js <filePath> <idColumn> <searchId> [nameColumn] [charsPerLine]
 *   filePath    - path to sorted file (absolute or relative to cwd)
 *   idColumn    - 1-based column index for the key (e.g. 1 for ID)
 *   searchId    - value to find
 *   nameColumn  - optional; if set, output only id and name columns (tab-separated)
 *   charsPerLine - optional; default 130, for internal estimates
 * Output: matching line to stdout, or exit 1 + stderr if not found
 */

const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { spawnSync } = require('child_process');

const LINEAR_SCAN_THRESHOLD = 4096;
const MAX_ITERATIONS = 80;

function parseArgs() {
  const filePath = process.argv[2];
  const idColumn = parseInt(process.argv[3], 10);
  const searchId = process.argv[4];
  const nameColumnArg = process.argv[5];
  const charsPerLineArg = process.argv[6];

  if (!filePath || Number.isNaN(idColumn) || idColumn < 1 || searchId === undefined) {
    process.stderr.write('Usage: node binary-search.js <filePath> <idColumn> <searchId> [nameColumn] [charsPerLine]\n');
    process.exit(1);
  }
  const nameColumn = nameColumnArg === undefined ? undefined : parseInt(nameColumnArg, 10);
  const charsPerLine = charsPerLineArg === undefined ? 130 : parseInt(charsPerLineArg, 10);
  if (nameColumn !== undefined && (Number.isNaN(nameColumn) || nameColumn < 1)) {
    process.stderr.write('Error: nameColumn must be a positive integer\n');
    process.exit(1);
  }
  if (Number.isNaN(charsPerLine) || charsPerLine < 1) {
    process.stderr.write('Error: charsPerLine must be a positive integer\n');
    process.exit(1);
  }
  return { filePath, idColumn, searchId, nameColumn, charsPerLine };
}

function getChunkScriptPath() {
  return path.join(__dirname, '../../file-line-chunk/scripts/chunk.js');
}

function getLineAtByte(absFilePath, skipBytes, rootDir) {
  const chunkPath = getChunkScriptPath();
  if (!fs.existsSync(chunkPath)) {
    throw new Error('file-line-chunk script not found: ' + chunkPath);
  }
  const result = spawnSync(
    process.execPath,
    [chunkPath, absFilePath, '1', '1', String(skipBytes)],
    { cwd: rootDir, encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 }
  );
  if (result.status !== 0) {
    throw new Error(result.stderr || 'chunk failed');
  }
  const outPath = result.stdout.trim().split('\n').pop().trim();
  if (!outPath || !fs.existsSync(outPath)) {
    throw new Error('chunk did not produce output file');
  }
  const content = fs.readFileSync(outPath, 'utf8').trim();
  return content ? content.split('\n')[0] : null;
}

function parseKey(line, col) {
  if (!line) return null;
  const fields = line.split('\t');
  const val = fields[col - 1];
  return val === undefined ? null : val.trim();
}

function compareKeys(a, b) {
  const numA = parseInt(a, 10);
  const numB = parseInt(b, 10);
  if (!Number.isNaN(numA) && !Number.isNaN(numB)) {
    if (numA < numB) return -1;
    if (numA > numB) return 1;
    return 0;
  }
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function outputLine(line, idColumn, nameColumn) {
  if (nameColumn !== undefined) {
    const fields = line.split('\t');
    const idVal = fields[idColumn - 1] !== undefined ? fields[idColumn - 1] : '';
    const nameVal = fields[nameColumn - 1] !== undefined ? fields[nameColumn - 1] : '';
    process.stdout.write(idVal + '\t' + nameVal + '\n');
  } else {
    process.stdout.write(line + '\n');
  }
}

function linearScanFromByte(absFilePath, lowByte, idColumn, searchId, nameColumn) {
  return new Promise((resolve, reject) => {
    const stream = fs.createReadStream(absFilePath, {
      encoding: 'utf8',
      start: lowByte,
      highWaterMark: 64 * 1024,
      autoClose: true,
    });
    const rl = readline.createInterface({ input: stream, crlfDelay: Infinity });
    let discardedPartial = true;
    let found = null;

    rl.on('line', (line) => {
      if (lowByte > 0 && discardedPartial) {
        discardedPartial = false;
        return;
      }
      const key = parseKey(line, idColumn);
      if (key === null) return;
      const cmp = compareKeys(searchId, key);
      if (cmp === 0) {
        found = line;
        rl.close();
        return;
      }
      if (cmp < 0) {
        rl.close();
        return;
      }
    });
    rl.on('close', () => resolve(found));
    rl.on('error', reject);
    stream.on('error', reject);
  });
}

async function binarySearch(absFilePath, fileSize, idColumn, searchId, nameColumn, rootDir) {
  let low = 0;
  let high = fileSize;
  let iterations = 0;

  while (high - low > LINEAR_SCAN_THRESHOLD && iterations < MAX_ITERATIONS) {
    iterations += 1;
    const mid = Math.floor((low + high) / 2);
    let line;
    try {
      line = getLineAtByte(absFilePath, mid, rootDir);
    } catch (err) {
      process.stderr.write('Error at mid ' + mid + ': ' + (err.message || String(err)) + '\n');
      break;
    }
    if (line === null || line === '') {
      high = mid;
      continue;
    }
    const key = parseKey(line, idColumn);
    if (key === null) {
      high = mid;
      continue;
    }
    const cmp = compareKeys(searchId, key);
    if (cmp === 0) {
      outputLine(line, idColumn, nameColumn);
      return true;
    }
    if (cmp < 0) {
      high = mid;
    } else {
      low = mid;
    }
  }

  const found = await linearScanFromByte(absFilePath, low, idColumn, searchId, nameColumn);
  if (found !== null) {
    outputLine(found, idColumn, nameColumn);
    return true;
  }
  return false;
}

async function main() {
  const startMs = Date.now();
  const rootDir = process.cwd();
  const { filePath, idColumn, searchId, nameColumn } = parseArgs();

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

  const fileSize = stat.size;
  if (fileSize === 0) {
    process.stderr.write('Error: file is empty\n');
    process.exit(1);
  }

  try {
    const found = await binarySearch(absFilePath, fileSize, idColumn, searchId, nameColumn, rootDir);
    const elapsed = Date.now() - startMs;
    if (!found) {
      process.stderr.write('Not found: ' + searchId + '\n');
      process.stderr.write('Execution time: ' + elapsed + ' ms\n');
      process.exit(1);
    }
    process.stderr.write('Execution time: ' + elapsed + ' ms\n');
  } catch (err) {
    process.stderr.write('Error: ' + (err.message || String(err)) + '\n');
    process.exit(1);
  }
}

main();
