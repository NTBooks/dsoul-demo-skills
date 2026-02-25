#!/usr/bin/env node
/**
 * Zip backup of project: all files not in .gitignore, plus .cursor and .vscode.
 * Always excludes node_modules. Saves zip in .dsoul/temp (creates dir if needed).
 * Usage: node backup.js
 * Author: DSoul.org
 */

const path = require('path');
const fs = require('fs');

const skillRoot = path.join(__dirname, '..');
const archiverPath = path.join(skillRoot, 'node_modules', 'archiver');
const ignorePath = path.join(skillRoot, 'node_modules', 'ignore');
if (!fs.existsSync(path.join(archiverPath, 'package.json'))) {
  process.stderr.write('Missing dependencies. Run: npm install --prefix .cursor/skills/project-backup\n');
  process.exit(1);
}
const archiver = require(archiverPath);
const ignore = require(ignorePath);

const projectRoot = process.cwd();

function loadIgnoreFilter() {
  const ig = ignore();
  const gitignorePath = path.join(projectRoot, '.gitignore');
  if (fs.existsSync(gitignorePath)) {
    const body = fs.readFileSync(gitignorePath, 'utf8');
    ig.add(body);
  }
  ig.add('node_modules');
  ig.add('node_modules/**');
  ig.add('**/node_modules');
  ig.add('**/node_modules/**');
  ig.add('.git');
  ig.add('.git/**');
  ig.add('**/.git');
  ig.add('**/.git/**');
  ig.add('project-backup-*.zip');
  ig.add('!.cursor');
  ig.add('!.cursor/**');
  ig.add('!.vscode');
  ig.add('!.vscode/**');
  return ig;
}

function toUnixRel(absolutePath) {
  const rel = path.relative(projectRoot, absolutePath);
  return rel.split(path.sep).join('/');
}

function walk(dir, ig, acc) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const ent of entries) {
    const full = path.join(dir, ent.name);
    const rel = toUnixRel(full);
    if (ent.isDirectory()) {
      if (ent.name === 'node_modules' || ent.name === '.git') continue;
      if (ig.ignores(rel)) continue;
      walk(full, ig, acc);
    } else {
      if (ent.name.startsWith('project-backup-') && ent.name.endsWith('.zip')) continue;
      if (ig.ignores(rel)) continue;
      acc.push({ full, rel });
    }
  }
}

function run() {
  const startMs = Date.now();
  const ig = loadIgnoreFilter();
  const files = [];
  walk(projectRoot, ig, files);

  const tempDir = path.join(projectRoot, '.dsoul', 'temp');
  if (!fs.existsSync(tempDir)) {
    fs.mkdirSync(tempDir, { recursive: true });
  }
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const zipName = `project-backup-${timestamp}.zip`;
  const zipPath = path.join(tempDir, zipName);

  const output = fs.createWriteStream(zipPath);
  const archive = archiver('zip', { zlib: { level: 9 } });

  output.on('close', () => {
    const elapsed = Date.now() - startMs;
    process.stdout.write(`Backup written: ${zipPath}\n`);
    process.stdout.write(`Files included: ${files.length}\n`);
    process.stdout.write('Execution time: ' + elapsed + ' ms\n');
  });

  archive.on('error', (err) => {
    process.stderr.write(`Error: ${err.message}\n`);
    process.exit(1);
  });

  archive.pipe(output);

  archive.append(
    [
      'Project backup',
      'Author: DSoul.org',
      `Created: ${new Date().toISOString()}`,
      `Files: ${files.length}`,
      ''
    ].join('\n'),
    { name: 'BACKUP_INFO.txt' }
  );

  for (const { full, rel } of files) {
    archive.file(full, { name: rel });
  }

  archive.finalize();
}

run();
