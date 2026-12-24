// JSONL object filter.
//
// Reads the sole file in /input (<id>.in) and writes /output/<id>.out
// containing, in input order, exactly those lines that parse per RFC 8259
// as a single JSON value whose top level is an object. Kept lines are
// written byte for byte as read, each followed by one LF.
//
// A line ends at an LF (0x0A) and nowhere else: a CR is an ordinary byte
// of its line (JSON white space), and a final line with no LF after it is
// still a line. When no line passes, the output file is still written,
// empty.

import {
  chmodSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";

const LF = 0x0a;
const OPEN_BRACE = 0x7b; // {
const SPACE = 0x20;
const TAB = 0x09;
const CR = 0x0d;

function isObjectLine(line: Buffer): boolean {
  // A JSON object, after optional JSON white space (space, tab, CR; LF
  // cannot occur inside a line), must begin with '{'. Anything else --
  // arrays, strings, numbers, literals, blank lines, and lines starting
  // with a character that is not JSON white space -- cannot pass, so it
  // needs no parse.
  let i = 0;
  while (i < line.length) {
    const b = line[i];
    if (b === SPACE || b === TAB || b === CR) {
      i++;
    } else {
      break;
    }
  }
  if (i >= line.length || line[i] !== OPEN_BRACE) {
    return false;
  }
  let value: unknown;
  try {
    value = JSON.parse(line.toString("utf8"));
  } catch {
    return false;
  }
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function main(): void {
  const names = readdirSync("/input")
    .filter((name) => !name.startsWith("."))
    .sort();
  if (names.length === 0) {
    return;
  }
  const name = names[0];
  const id = name.endsWith(".in") ? name.slice(0, -3) : name;
  const data = readFileSync(`/input/${name}`);

  const kept: Buffer[] = [];
  const newline = Buffer.from([LF]);
  let start = 0;
  // Split at LF bytes only. A trailing LF ends the last line and starts
  // no new one; a file of 0 bytes has no lines at all.
  while (start < data.length) {
    const end = data.indexOf(LF, start);
    const lineEnd = end === -1 ? data.length : end;
    const line = data.subarray(start, lineEnd);
    if (isObjectLine(line)) {
      kept.push(line, newline);
    }
    if (end === -1) {
      break;
    }
    start = end + 1;
  }

  mkdirSync("/output", { recursive: true });
  const outPath = `/output/${id}.out`;
  writeFileSync(outPath, Buffer.concat(kept), { mode: 0o644 });
  // The mode above is masked by the process umask; set 0644 exactly.
  chmodSync(outPath, 0o644);
}

main();
