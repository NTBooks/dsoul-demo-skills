#!/usr/bin/env node
/**
 * Generate cool music facts for an artist from a MusicBrainz-style SQLite database.
 * Usage: node facts.js [--db <dbPath>] "<artist name>"
 * Output: JSON with totalTracks, distinctSongs, mostReleased, longest, shortest, etc.
 * Author: DSoul.org
 */

const path = require('path');
const fs = require('fs');

const skillRoot = path.join(__dirname, '..');
const dbModulePath = path.join(skillRoot, 'node_modules', 'sqlite3');
if (!fs.existsSync(path.join(dbModulePath, 'package.json'))) {
  process.stderr.write('Missing dependencies. Run: npm install --prefix .cursor/skills/music-facts\n');
  process.exit(1);
}
const sqlite3 = require(dbModulePath);

const projectRoot = process.cwd();
const DEFAULT_DB = 'musicdb/music.db';

function parseArgs(argv) {
  const args = argv.slice(2);
  let dbPath = DEFAULT_DB;
  let artistName = null;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--db' && args[i + 1]) {
      dbPath = args[i + 1];
      i += 1;
    } else if (args[i] && !args[i].startsWith('--')) {
      artistName = args[i];
    }
  }
  return { dbPath, artistName };
}

function openDb(dbPath) {
  return new Promise((resolve, reject) => {
    const resolved = path.isAbsolute(dbPath) ? dbPath : path.join(projectRoot, dbPath);
    if (!fs.existsSync(resolved)) {
      reject(new Error(`Database not found: ${resolved}`));
      return;
    }
    const db = new sqlite3.Database(resolved, sqlite3.OPEN_READONLY, (err) => {
      if (err) reject(err);
      else resolve(db);
    });
  });
}

function closeDb(db) {
  return new Promise((resolve, reject) => {
    db.close((err) => {
      if (err) reject(err);
      else resolve();
    });
  });
}

function all(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

async function run(dbPath, artistName) {
  const db = await openDb(dbPath);

  try {
    const artists = await all(
      db,
      'SELECT id, name FROM artist_with_header WHERE name = ?',
      [artistName]
    );

    if (!artists || artists.length === 0) {
      process.stderr.write(`Artist not found: "${artistName}"\n`);
      process.exit(1);
    }

    const ids = artists.map((a) => a.id);
    const placeholders = ids.map(() => '?').join(',');
    const totalTracksResult = await all(
      db,
      `SELECT COUNT(*) AS total FROM track_with_header WHERE artist_credit IN (${placeholders})`,
      ids
    );
    const distinctResult = await all(
      db,
      `SELECT COUNT(DISTINCT name) AS cnt FROM track_with_header WHERE artist_credit IN (${placeholders})`,
      ids
    );
    const mostReleased = await all(
      db,
      `SELECT name, COUNT(*) AS releases FROM track_with_header WHERE artist_credit IN (${placeholders}) GROUP BY name ORDER BY releases DESC LIMIT 10`,
      ids
    );
    const longest = await all(
      db,
      `SELECT name, length FROM track_with_header WHERE artist_credit IN (${placeholders}) AND length != '\\N' AND CAST(length AS INTEGER) > 0 ORDER BY CAST(length AS INTEGER) DESC LIMIT 5`,
      ids
    );
    const shortest = await all(
      db,
      `SELECT name, length FROM track_with_header WHERE artist_credit IN (${placeholders}) AND length != '\\N' AND CAST(length AS INTEGER) > 0 AND CAST(length AS INTEGER) < 60000 ORDER BY CAST(length AS INTEGER) ASC LIMIT 5`,
      ids
    );
    const longestNonPodcast = await all(
      db,
      `SELECT name, length FROM track_with_header WHERE artist_credit IN (${placeholders}) AND length != '\\N' AND CAST(length AS INTEGER) > 0 AND name NOT LIKE '%Podcast%' ORDER BY CAST(length AS INTEGER) DESC LIMIT 5`,
      ids
    );

    const out = {
      artists: artists.map((a) => ({ id: a.id, name: a.name })),
      totalTracks: totalTracksResult[0]?.total ?? 0,
      distinctSongs: distinctResult[0]?.cnt ?? 0,
      mostReleased,
      longest,
      shortest,
      longestNonPodcast: longestNonPodcast.length > 0 ? longestNonPodcast : null,
    };

    process.stdout.write(JSON.stringify(out, null, 2) + '\n');
  } finally {
    await closeDb(db);
  }
}

const { dbPath, artistName } = parseArgs(process.argv);
if (!artistName) {
  process.stderr.write('Usage: node facts.js [--db <dbPath>] "<artist name>"\n');
  process.exit(1);
}

run(dbPath, artistName).catch((err) => {
  process.stderr.write(`${err.message}\n`);
  process.exit(1);
});
