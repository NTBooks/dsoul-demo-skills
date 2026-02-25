# file-line-chunk

Extract a range of lines from a very large file (multi-GB) without loading the whole file into memory. Uses Node.js streams and sequential reading.

**Version:** 0.1
**Author:** DSoul.org
**License:** MIT

## Usage

```bash
node .cursor/skills/file-line-chunk/scripts/chunk.js <filePath> <startLine> <endLine> [skipBytes]
```

- Line numbers are 1-based and inclusive
- Optional `skipBytes` starts the stream at a byte offset (first partial line is discarded)

Output is written to `.dsoul/temp/<basename>_L<start>-<end>.txt`.

## Requirements

- Node.js 14+
- No npm dependencies
