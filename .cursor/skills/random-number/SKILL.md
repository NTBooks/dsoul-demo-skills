---
name: random-number
description: Generate a cryptographically secure random integer between two specified numbers (inclusive). Use when the user asks for a random number, a random integer, roll a die, pick a number between X and Y, or similar requests in chat.
license: MIT
metadata:
  author: DSoul.org
  version: "0.1"
---


# Cryptographically Secure Random Number

**Accuracy of results is the top priority.** This is a numeric/computational skill: the value must be from the script’s actual output (run the script; do not invent or substitute a number). The result must be a single integer in the requested range (inclusive).

Generate a random integer between a minimum and maximum (inclusive) using Node.js `crypto.randomInt`. Use this skill whenever the user asks for a random number in chat.

## When to use

- User asks for "a random number", "random integer", "pick a number between X and Y"
- User asks to "roll a die" or "roll d20" (treat as range 1–6 or 1–20)
- Any request for a single random value within a numeric range

## Instructions

1. **Parse the range** from the user's message. If they only give one number (e.g. "random number up to 100"), treat as 1 to that number. If they give no numbers, ask for min and max or use a sensible default (e.g. 1–100).
2. **Run the script** with min and max (inclusive):
   ```bash
   node .cursor/skills/random-number/scripts/random-between.js <min> <max>
   ```
3. **Return the output** to the user (the script prints a single integer to stdout).

**Intermediate and output files:** If you write a helper script or output file when using this skill, put it in **`.dsoul/temp`** (create the directory if it doesn’t exist).

## Requirements

- **Node.js** must be available (version 14 or later). The script uses the built-in `crypto` module; no `npm install` is needed.
- If the project has no Node.js or the user is not in a Node environment, run the script from the workspace root so the path to the skill script resolves. If Node is not installed, inform the user that Node.js 14+ is required and suggest installing it (e.g. from nodejs.org or via a version manager).

## Script

**random-between.js**: Reads two integer arguments (min, max), validates them, and prints one cryptographically secure random integer in the range [min, max] (inclusive).

```bash
node .cursor/skills/random-number/scripts/random-between.js 1 100
# Example output: 42
```

## Examples

| User says | Invoke as |
|-----------|-----------|
| "Give me a random number between 1 and 10" | `node .../random-between.js 1 10` |
| "Roll a d6" | `node .../random-between.js 1 6` |
| "Random number from 0 to 99" | `node .../random-between.js 0 99` |
