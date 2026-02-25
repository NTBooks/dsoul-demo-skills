# dsoul-skill-fix

Ensures each project skill under `.cursor/skills/` conforms to the [Agent Skills specification](https://agentskills.io/specification). Adds `.gitignore`, `license.txt`, and rewrites SKILL.md frontmatter to use the spec-compliant `metadata:` section.

**Version:** 0.1
**Author:** DSoul.org
**License:** MIT

## Overview

Scans all sibling skill directories and for each one:

- Creates or merges `.gitignore` with `node_modules` and `.dsoul/temp`
- Adds `license.txt` (MIT or Apache) for skills missing one
- Updates SKILL.md frontmatter so `license` is top-level and `author`/`version` are nested under `metadata:` per the [spec](https://agentskills.io/specification)

## Usage

```bash
node .cursor/skills/dsoul-skill-fix/scripts/fix.js "<author name>" <mit|apache|none> [version]
```

Version defaults to `"0.1"` if omitted.

## Requirements

- Node.js 14+
- No npm dependencies
