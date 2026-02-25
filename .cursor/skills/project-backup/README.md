# project-backup

Create a zip backup of the project containing all working files. Respects `.gitignore` but always includes `.cursor` and `.vscode`; always excludes `node_modules`.

**Version:** 0.1
**Author:** DSoul.org
**License:** MIT

## Overview

Walks the project tree, applies ignore rules, and creates a timestamped zip archive in `.dsoul/temp` with a `BACKUP_INFO.txt` manifest inside.

## Setup

```bash
npm install --prefix .cursor/skills/project-backup
```

## Usage

```bash
node .cursor/skills/project-backup/scripts/backup.js
```

Output: `.dsoul/temp/project-backup-<timestamp>.zip`

## Requirements

- Node.js 14+
- `archiver`, `ignore` (installed via `npm install`)
