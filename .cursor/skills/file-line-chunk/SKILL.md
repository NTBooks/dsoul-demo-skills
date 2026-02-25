---
name: file-line-chunk
description: Read a chunk of lines from a huge file (multi-GB) without loading the whole file. Uses Node.js streams and sequential reading; user provides file path and 1-based line range; output is written to .dsoul/temp for further work. Use when the user wants to examine a slice of a very large file, extract lines N–M from a big file, or work with a portion of a huge log/text file.
license: MIT
metadata:
  author: DSoul.org
  version: "0.1"
---

# File Line Chunk

Extract a range of lines from a very large file (e.g. multi-gigabyte) without opening the entire file in memory. The script streams the file, skips to the start line, collects the requested lines, and writes them to a temp file under `.dsoul/temp`.

## When to use

- User wants to **examine** or **extract** a specific line range from a huge file
- User mentions "chunk of lines", "lines N to M", "slice of a big file", or "portion of a multi-GB file"
- User needs to work with a subset of a large log, CSV, or text file without loading it all

## Instructions

1. **Parse** from the user: the **file path** to the huge file, the **line number range** (start and end, 1-based inclusive), and optionally a **skip bytes** offset.
2. **Run from workspace root** so `.dsoul/temp` is available:
   ```bash
   node .cursor/skills/file-line-chunk/scripts/chunk.js <filePath> <startLine> <endLine> [skipBytes]
   ```
3. The script writes the chunk to `.dsoul/temp/<basename>_L<start>-<end>.txt` (or `<basename>_skip<skipBytes>_L<start>-<end>.txt` when `skipBytes` is used) and prints that path to stdout. Use that path for further work.

Paths may be absolute or relative to the current working directory. Line numbers are **1-based** and **inclusive** (e.g. 1–100 means lines 1 through 100). When **skipBytes** is given, the stream starts at that byte offset; the first (possibly partial) line after the skip is discarded so line 1 is the first full line after the skip. Use skipBytes when you know how much of the file to skip (e.g. from binary search) to avoid reading from the start.

## Requirements

- **Node.js** (no extra deps). Uses `fs`, `path`, and `readline` (built-in).
- Run from project root so `.dsoul/temp` exists or can be created.
- The source file is read once via a stream; only the requested lines and a small buffer are kept in memory.

## Output

- **Success:** Creates `.dsoul/temp/<basename>_L<start>-<end>.txt` and prints the absolute path. If the file has fewer lines than `endLine`, the output contains up to the last line of the file.
- **Errors:** Exits non-zero and writes a message to stderr (e.g. file not found, invalid line range).

## Examples

| User says | Invoke |
|-----------|--------|
| "Extract lines 1000–2000 from big.log" | `node .cursor/skills/file-line-chunk/scripts/chunk.js big.log 1000 2000` |
| "Get lines 1 to 500 from /var/log/huge.csv" | `node .cursor/skills/file-line-chunk/scripts/chunk.js /var/log/huge.csv 1 500` |
| "Chunk of lines 100000–100100 from data.txt" | `node .cursor/skills/file-line-chunk/scripts/chunk.js data.txt 100000 100100` |
| "First line after byte 1M in big.log" | `node .cursor/skills/file-line-chunk/scripts/chunk.js big.log 1 1 1048576` |

After running, use the printed temp file path for editing, analysis, or piping into other tools.
