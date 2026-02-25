---
name: dsoul-skill-fix
description: Ensures each project skill conforms to the Agent Skills spec (https://agentskills.io/specification). Adds .gitignore, license.txt, and updates SKILL.md frontmatter to use the spec-compliant metadata section. Use when the user asks to fix skills, add licenses, or run "dsoul skill fix".
license: MIT
metadata:
  author: DSoul.org
  version: "0.1"
---

# DSoul Skill Fix

Ensures every skill under `.cursor/skills/` conforms to the [Agent Skills specification](https://agentskills.io/specification). For each skill the fixer:

1. Ensures a `.gitignore` exists ignoring `node_modules` and `.dsoul/temp` (creates or merges)
2. Adds `license.txt` for skills missing one (MIT or Apache)
3. Updates SKILL.md frontmatter to match the spec: `license` as a top-level field, `author` and `version` nested under `metadata:`

Skips the dsoul-skill-fix skill itself. Does not overwrite existing `license.txt`.

### Spec-compliant frontmatter format

Per [agentskills.io/specification](https://agentskills.io/specification), the SKILL.md frontmatter should look like:

```yaml
---
name: skill-name
description: What the skill does and when to use it.
license: MIT
metadata:
  author: DSoul.org
  version: "0.1"
---
```

## When to use

- User asks to "fix" their skills, add licenses to skills, or run "dsoul skill fix"
- User wants skills to conform to the [Agent Skills spec](https://agentskills.io/specification)
- User wants to add license.txt and/or metadata to skills that don't have them

## Workflow

1. **Ask the user** (in chat):
   - **Author name:** "What author name should I use for the skills?" (e.g. "DSoul.org" or "Your Name"). This is set in each skill's `metadata.author` and license copyright line.
   - **License:** "For skills missing a license, use MIT, Apache, or No License?" (No License = do not add a license.txt file.)
   - **Version:** optional (default: "0.1"). Set in each skill's `metadata.version`.

2. **Run the script** from the **workspace root** with the user's choices:

   ```bash
   node .cursor/skills/dsoul-skill-fix/scripts/fix.js "<author name>" <mit|apache|none> [version]
   ```

   Examples:
   - `node .cursor/skills/dsoul-skill-fix/scripts/fix.js "DSoul.org" mit`
   - `node .cursor/skills/dsoul-skill-fix/scripts/fix.js "Jane Doe" apache 1.0`
   - `node .cursor/skills/dsoul-skill-fix/scripts/fix.js "DSoul.org" none`

3. The script updates all sibling skills:
   - Ensures `.gitignore` with `node_modules` and `.dsoul/temp`
   - Adds `license.txt` for skills missing one (MIT or Apache)
   - Rewrites SKILL.md frontmatter to the spec format (`license` top-level, `author`/`version` under `metadata:`)

## Requirements

- Node.js 14+
- No npm dependencies (uses only `fs` and `path`)

Script path: `.cursor/skills/dsoul-skill-fix/scripts/fix.js`.
