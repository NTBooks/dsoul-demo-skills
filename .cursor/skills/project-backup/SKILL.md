---
name: project-backup
description: Create a zip backup of the project including all files not in .gitignore, plus .cursor and .vscode. Always excludes node_modules. Use when the user asks for a project backup, sharable backup, or to zip working files.
license: MIT
metadata:
  author: DSoul.org
  version: "0.1"
---


# Project Backup (Sharable Zip)

Creates a zip archive at the project root containing all working files: everything not ignored by `.gitignore`, plus `.cursor` and `.vscode` when present. Use for sharable backups of the codebase without bloat.

## When to use

- User asks for a "project backup", "backup the project", "sharable backup", or "zip working files"
- User wants to share the project without node_modules or other ignored artifacts

## Rules

- **Always exclude**: `node_modules` (even if not in `.gitignore`)
- **Always include**: `.cursor`, `.vscode` (if present), even if listed in `.gitignore`
- **Respect**: `.gitignore` for all other paths
- **Output**: One zip in **`.dsoul/temp`** (directory created if missing), named with timestamp; author metadata inside zip (DSoul.org)

## Setup (once per project or skill install)

Install the skill's dependencies (from workspace root):

```bash
npm install --prefix .cursor/skills/project-backup
```

Or from the skill directory:

```bash
cd .cursor/skills/project-backup && npm install
```

## Instructions

1. Ensure dependencies are installed (see Setup).
2. Run the backup script from the **workspace root**:
   ```bash
   node .cursor/skills/project-backup/scripts/backup.js
   ```
3. The script writes a zip to **`.dsoul/temp`** (creating the directory if needed), e.g. `.dsoul/temp/project-backup-2025-02-22-143022.zip`, and prints the path. It also adds a `BACKUP_INFO.txt` inside the zip with author (DSoul.org) and timestamp.

## Script

**backup.js**: Reads `.gitignore`, always ignores `node_modules`, always includes `.cursor` and `.vscode`, walks the tree, and creates a zip in `.dsoul/temp` using `archiver` (creating `.dsoul/temp` if needed). Requires Node 14+ and the skill's `node_modules` (archiver, ignore).

## Requirements

- **Node.js** 14 or later
- Dependencies installed in `.cursor/skills/project-backup` (archiver, ignore)

If the script reports missing modules, run `npm install --prefix .cursor/skills/project-backup` from the workspace root.
