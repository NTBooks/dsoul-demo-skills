#!/usr/bin/env node
/**
 * Ensure skills conform to the Agent Skills spec (https://agentskills.io/specification).
 * Adds .gitignore, license.txt, and spec-compliant SKILL.md frontmatter (metadata section).
 * Usage: node fix.js "<author name>" <mit|apache|none> [version]
 */

const path = require('path');
const fs = require('fs');

const projectRoot = process.cwd();
const skillsDir = path.join(projectRoot, '.cursor', 'skills');
const thisSkillName = 'dsoul-skill-fix';
const year = new Date().getFullYear();

const MIT_TEMPLATE = (author) => `MIT License

Copyright (c) ${year} ${author}

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
`;

// Path to project root .dsoul/temp from any skill at .cursor/skills/<name>/
const GITIGNORE_ENTRIES = ['node_modules', '../../../.dsoul/temp'];

function getSkillDirs() {
  if (!fs.existsSync(skillsDir)) {
    return [];
  }
  const entries = fs.readdirSync(skillsDir, { withFileTypes: true });
  const out = [];
  for (const ent of entries) {
    if (!ent.isDirectory()) continue;
    if (ent.name === thisSkillName) continue;
    const skillPath = path.join(skillsDir, ent.name);
    const skillMd = path.join(skillPath, 'SKILL.md');
    if (fs.existsSync(skillMd)) {
      out.push({ name: ent.name, path: skillPath, skillMd, licenseTxt: path.join(skillPath, 'license.txt') });
    }
  }
  return out;
}

function getSkillsMissingLicense(skillDirs) {
  return skillDirs.filter((s) => !fs.existsSync(s.licenseTxt));
}

function ensureSkillGitignore(skillPath) {
  const gitignorePath = path.join(skillPath, '.gitignore');
  let lines = [];
  if (fs.existsSync(gitignorePath)) {
    const content = fs.readFileSync(gitignorePath, 'utf8');
    lines = content.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  }
  lines = lines.filter((l) => l !== '.dsoul/temp');
  const existing = new Set(lines);
  let changed = false;
  for (const entry of GITIGNORE_ENTRIES) {
    if (!existing.has(entry)) {
      lines.push(entry);
      existing.add(entry);
      changed = true;
    }
  }
  if (changed) {
    fs.writeFileSync(gitignorePath, lines.join('\n') + (lines.length ? '\n' : ''), 'utf8');
    return true;
  }
  return false;
}

const APACHE_TEMPLATE = (author) => `Apache License, Version 2.0

Copyright ${year} ${author}

Licensed under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License.
You may obtain a copy of the License at

    http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software
distributed under the License is distributed on an "AS IS" BASIS,
WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
See the License for the specific language governing permissions and
limitations under the License.
`;


function ensureFrontmatterSpec(skillMdPath, author, licenseType, version) {
  let content = fs.readFileSync(skillMdPath, 'utf8');
  const open = content.indexOf('---');
  if (open === -1) return;
  const afterOpen = content.slice(open + 3);
  const close = afterOpen.indexOf('---');
  if (close === -1) return;
  const frontmatter = afterOpen.slice(0, close);
  const rest = content.slice(open + 3 + close + 3);

  let lines = frontmatter.split(/\r?\n/).filter((l) => l.trim() !== '');

  // Remove old top-level author/version and any existing metadata/license block
  lines = lines.filter((l) => {
    const trimmed = l.trim();
    if (/^author:\s/.test(trimmed)) return false;
    if (/^version:\s/.test(trimmed)) return false;
    if (/^license:\s/.test(trimmed)) return false;
    if (/^metadata:\s*$/.test(trimmed)) return false;
    if (/^\s+author:\s/.test(l)) return false;
    if (/^\s+version:\s/.test(l)) return false;
    return true;
  });

  // Per https://agentskills.io/specification: license is top-level, author/version go under metadata
  const licenseName = licenseType === 'mit' ? 'MIT' : licenseType === 'apache' ? 'Apache-2.0' : null;
  if (licenseName) {
    lines.push(`license: ${licenseName}`);
  }
  lines.push('metadata:');
  lines.push(`  author: ${author}`);
  lines.push(`  version: "${version}"`);

  const newContent = '---\n' + lines.join('\n') + '\n---' + rest;
  fs.writeFileSync(skillMdPath, newContent, 'utf8');
}

function main() {
  const startMs = Date.now();
  const args = process.argv.slice(2);
  const author = args[0];
  const licenseType = (args[1] || '').toLowerCase();

  const version = args[2] || '0.1';

  if (!author) {
    process.stderr.write('Usage: node fix.js "<author name>" <mit|apache|none> [version]\n');
    process.exit(1);
  }
  if (!['mit', 'apache', 'none'].includes(licenseType)) {
    process.stderr.write('License must be: mit, apache, or none\n');
    process.exit(1);
  }

  const allSkills = getSkillDirs();
  if (allSkills.length === 0) {
    process.stdout.write('No skills found. Nothing to do.\n');
    process.stdout.write('Execution time: ' + (Date.now() - startMs) + ' ms\n');
    return;
  }

  const gitignoreUpdated = [];
  for (const skill of allSkills) {
    if (ensureSkillGitignore(skill.path)) {
      gitignoreUpdated.push(skill.name);
    }
  }
  if (gitignoreUpdated.length > 0) {
    process.stdout.write(`Added/updated .gitignore in ${gitignoreUpdated.length} skill(s): ${gitignoreUpdated.join(', ')}\n`);
  }

  const skillsMissingLicense = getSkillsMissingLicense(allSkills);
  const licenseUpdated = [];
  for (const skill of skillsMissingLicense) {
    if (licenseType === 'mit') {
      fs.writeFileSync(skill.licenseTxt, MIT_TEMPLATE(author), 'utf8');
    } else if (licenseType === 'apache') {
      fs.writeFileSync(skill.licenseTxt, APACHE_TEMPLATE(author), 'utf8');
    }
    licenseUpdated.push(skill.name);
  }
  if (licenseUpdated.length > 0) {
    process.stdout.write(`Added license.txt (${licenseType}) to ${licenseUpdated.length} skill(s): ${licenseUpdated.join(', ')}\n`);
  }

  const frontmatterUpdated = [];
  for (const skill of allSkills) {
    ensureFrontmatterSpec(skill.skillMd, author, licenseType, version);
    frontmatterUpdated.push(skill.name);
  }
  if (frontmatterUpdated.length > 0) {
    process.stdout.write(`Updated SKILL.md frontmatter (agentskills.io spec) in ${frontmatterUpdated.length} skill(s): ${frontmatterUpdated.join(', ')}\n`);
  }

  if (gitignoreUpdated.length === 0 && licenseUpdated.length === 0 && frontmatterUpdated.length === 0) {
    process.stdout.write('All skills already conform to spec. Nothing to do.\n');
  }

  const elapsed = Date.now() - startMs;
  process.stdout.write('Execution time: ' + elapsed + ' ms\n');
}

main();
