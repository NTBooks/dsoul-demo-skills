---
name: music-facts
description: Generate cool music facts for an artist from a MusicBrainz-style SQLite database. Outputs catalog size, most-released songs, longest and shortest tracks in a consistent formatted style. Use when the user wants "music facts", "artist facts", or "cool facts about [artist]" from their music database.
license: MIT
metadata:
  author: DSoul.org
  version: "0.1"
---

# Music Facts

Generate formatted "cool music facts" for any artist using a **MusicBrainz-style** SQLite database. The skill runs aggregate queries (total tracks, distinct songs, most-released songs, longest/shortest tracks) and outputs structured data so the agent can present it in the same style every time.

## Prerequisite

- A **music.db** (or equivalent) built from **MusicBrainz** data in the format produced by the **tsv-to-sqlite** skill:
  - Table **artist_with_header** with at least columns: `id`, `name`
  - Table **track_with_header** with at least columns: `name`, `length`, `artist_credit`

Create the database with tsv-to-sqlite from MusicBrainz dump TSVs (e.g. `artist_with_header.tsv`, `track_with_header.tsv`) and store it (e.g. in a `musicdb/` folder). Then use this skill with that DB path.

## When to use

- User wants "cool music facts" about an artist, "music facts for [artist]", or "the same format as Soundgarden/TMBG facts" for another artist
- User has a MusicBrainz-format music.db and wants to generate the formatted facts (catalog size, most-released songs, longest/shortest tracks) for any artist

## Setup

Install dependencies from the workspace root:

```bash
npm install --prefix .cursor/skills/music-facts
```

Or from the skill directory: `cd .cursor/skills/music-facts && npm install`

All commands below are run from the **workspace root**. Script path: `.cursor/skills/music-facts/scripts/facts.js`.

## Workflow

1. **Ensure the database exists** and has the required tables (`artist_with_header`, `track_with_header`). If the user hasn’t specified a DB path, use a sensible default (e.g. `musicdb/music.db`).
2. **Run the script** with the database path and the artist name:

   ```bash
   node .cursor/skills/music-facts/scripts/facts.js [--db <dbPath>] "<artist name>"
   ```

   - **&lt;artist name&gt;** – exact or partial artist name (e.g. `Soundgarden`, `They Might Be Giants`). Required.
   - **--db &lt;dbPath&gt;** – path to the SQLite music database. Optional. Default: `musicdb/music.db`.

3. **Read the script output.** The script prints JSON to stdout with:
   - `artists` – list of `{ id, name }` matching the given name (so you know which artist_credit ids were used)
   - `totalTracks` – total track rows for that artist
   - `distinctSongs` – count of distinct track names
   - `mostReleased` – top 10 `{ name, releases }` by release count
   - `longest` – top 5 `{ name, length }` (length in ms)
   - `shortest` – up to 5 shortest tracks under 60s `{ name, length }`
   - `longestNonPodcast` – (optional) top 5 longest excluding titles containing "Podcast" (if any)

4. **Format the facts for the user** in the same style as the Soundgarden/They Might Be Giants examples: **Catalog size**, **Most-released songs** (numbered list), **Longest** / **Shortest** with lengths in human-readable form (e.g. ~X min, ~Y sec), and a **TL;DR** line. Use the JSON only; do not invent numbers.

If no artists are found, the script exits non-zero and writes a message to stderr. Tell the user the artist wasn’t found and suggest checking the name or the database.

## Requirements

- Node.js 14+
- Dependency: `sqlite3` in `.cursor/skills/music-facts`
- Database: MusicBrainz-style schema (`artist_with_header`, `track_with_header`) as produced by tsv-to-sqlite from MusicBrainz dumps

If the script reports missing modules, run `npm install --prefix .cursor/skills/music-facts` from the workspace root.

**Execution time:** On large MusicBrainz databases (e.g. 50M+ track rows), the script may take 1–2 minutes to run; it performs several aggregate queries.

## Examples

| User says | Invoke |
|-----------|--------|
| "Cool music facts about Soundgarden" | `node .cursor/skills/music-facts/scripts/facts.js --db musicdb/music.db "Soundgarden"` |
| "Same facts for They Might Be Giants" | `node .cursor/skills/music-facts/scripts/facts.js --db musicdb/music.db "They Might Be Giants"` |
| "Music facts for Nine Inch Nails" (default db) | `node .cursor/skills/music-facts/scripts/facts.js "Nine Inch Nails"` |

After running, format the returned JSON into the usual facts layout (Catalog size, Most-released, Longest, Shortest, TL;DR) for the user.
