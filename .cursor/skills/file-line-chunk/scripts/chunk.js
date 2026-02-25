#!/usr/bin/env node
/**
 * Read a chunk of lines from a huge file without loading the whole file.
 * Uses Node.js fs.createReadStream + readline (streaming); only the requested
 * line range is kept in memory and written to .dsoul/temp.
 *
 * Usage: node chunk.js <filePath> <startLine> <endLine> [skipBytes]
 *   filePath  - path to the file (absolute or relative to cwd)
 *   startLine - 1-based first line (inclusive) after any skip
 *   endLine   - 1-based last line (inclusive)
 *   skipBytes - optional; start reading from this byte offset, then discard to
 *               next newline so the first counted line is the first full line after skip
 * Output: absolute path to .dsoul/temp/<basename>_L<start>-<end>.txt (or _skip<N>_L... when skipBytes used)
 */

const fs = require('fs');
const path = require('path');
const readline = require('readline');

const TEMP_DIR = '.dsoul/temp';

function parseArgs() {
  const filePath = process.argv[2];
  const startLine = parseInt(process.argv[3], 10);
  const endLine = parseInt(process.argv[4], 10);
  const skipBytesArg = process.argv[5];
  const skipBytes = skipBytesArg === undefined ? 0 : parseInt(skipBytesArg, 10);

  if (!filePath || Number.isNaN(startLine) || Number.isNaN(endLine)) {
    process.stderr.write('Usage: node chunk.js <filePath> <startLine> <endLine> [skipBytes]\n');
    process.exit(1);
  }
  if (startLine < 1 || endLine < 1) {
    process.stderr.write('Error: startLine and endLine must be >= 1\n');
    process.exit(1);
  }
  if (startLine > endLine) {
    process.stderr.write('Error: startLine must be <= endLine\n');
    process.exit(1);
  }
  if (Number.isNaN(skipBytes) || skipBytes < 0) {
    process.stderr.write('Error: skipBytes must be a non-negative integer\n');
    process.exit(1);
  }
  return { filePath, startLine, endLine, skipBytes };
}

function ensureTempDir(rootDir) {
  const dir = path.join(rootDir, TEMP_DIR);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

function outPath(rootDir, filePath, startLine, endLine, skipBytes) {
  const name = path.basename(filePath);
  const skipPart = skipBytes > 0 ? '_skip' + skipBytes : '';
  const filename = (name || 'chunk') + skipPart + '_L' + startLine + '-' + endLine + '.txt';
  return path.join(ensureTempDir(rootDir), filename);
}

/**
 * Stream file; if skipBytes > 0 start at that byte, discard the first
 * (possibly partial) line so we are at a line boundary, then count lines
 * from 1 and collect startLine..endLine, write to outPath.
 */
async function extractChunk(absFilePath, startLine, endLine, skipBytes, outFilePath) {
  const lines = [];
  let current = 0;
  let discardedPartial = false;

  const opts = {
    encoding: 'utf8',
    highWaterMark: 64 * 1024,
    autoClose: true,
  };
  if (skipBytes > 0) {
    opts.start = skipBytes;
  }

  const stream = fs.createReadStream(absFilePath, opts);

  const rl = readline.createInterface({ input: stream, crlfDelay: Infinity });

  await new Promise((resolve, reject) => {
    rl.on('line', (line) => {
      if (skipBytes > 0 && !discardedPartial) {
        discardedPartial = true;
        return;
      }
      current += 1;
      if (current < startLine) return;
      if (current > endLine) {
        rl.close();
        return;
      }
      lines.push(line);
    });
    rl.on('close', () => resolve());
    rl.on('error', reject);
    stream.on('error', reject);
  });

  const content = lines.join('\n') + (lines.length ? '\n' : '');
  fs.writeFileSync(outFilePath, content, 'utf8');
  return lines.length;
}

async function main() {
  const startMs = Date.now();
  const rootDir = process.cwd();
  const { filePath, startLine, endLine, skipBytes } = parseArgs();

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

  if (skipBytes >= stat.size) {
    process.stderr.write('Error: skipBytes must be less than file size\n');
    process.exit(1);
  }

  const outFilePath = outPath(rootDir, absFilePath, startLine, endLine, skipBytes);

  try {
    await extractChunk(absFilePath, startLine, endLine, skipBytes, outFilePath);
    const elapsed = Date.now() - startMs;
    process.stdout.write(path.resolve(outFilePath) + '\n');
    process.stdout.write('Execution time: ' + elapsed + ' ms\n');
  } catch (err) {
    process.stderr.write('Error: ' + (err.message || String(err)) + '\n');
    process.exit(1);
  }
}

main();
