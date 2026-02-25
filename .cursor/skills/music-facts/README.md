# music-facts

Generate formatted music facts for any artist from a MusicBrainz-style SQLite database. Reports catalog size, most-released songs, longest and shortest tracks.

**Version:** 0.1
**Author:** DSoul.org
**License:** MIT

## Prerequisites

A SQLite database built from MusicBrainz TSV dumps (via the `tsv-to-sqlite` skill) with tables `artist_with_header` and `track_with_header`.

## Setup

```bash
npm install --prefix .cursor/skills/music-facts
```

## Usage

```bash
node .cursor/skills/music-facts/scripts/facts.js [--db <dbPath>] "<artist name>"
```

Default database path: `musicdb/music.db`

Outputs JSON with total tracks, distinct songs, most-released songs, longest/shortest tracks.

## Requirements

- Node.js 14+
- `sqlite3` (installed via `npm install`)
