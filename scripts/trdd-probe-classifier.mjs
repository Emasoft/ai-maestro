#!/usr/bin/env node
/**
 * Classify every `blocker[-_]?probe` hit in lib/trdd-doctor.ts by PARENT NODE.
 *
 * This is the instrument behind TRDD-0SRD09AX's measured table. It exists in the
 * repo because the card's method is "meant to be COPIED, not merely read" — a
 * measured table whose generator lives in a temp directory has an audit trail
 * that ends at the claim.
 *
 * Run:
 *   node scripts/trdd-probe-classifier.mjs
 *
 * The rule, stated in the form that produces the counts:
 *   - a matched string or template node is classified by its NEAREST ENCLOSING
 *     ANCESTOR — an ElementAccessExpression is a READ, a PropertyAssignment
 *     named `message` or `rule` is an EMIT. NOT by the immediate parent: a
 *     template node's parent is a TemplateExpression and the `message`
 *     assignment is one level further up, so a parent rule reaches only 2 of
 *     the 4 EMITs.
 *   - comment matches are collected as a SET KEYED BY SOURCE POSITION, so a
 *     comment reachable through both a statement and its first child is counted
 *     once.
 *   - every matched node must land in a bucket, and the UNCLASSIFIED count is
 *     reported, so a rule that under-reaches is visible rather than silent.
 *   - the number of matched nodes absorbed PER ANCESTOR is reported, which is
 *     what catches a multi-line template (its TemplateHead / TemplateMiddle /
 *     TemplateTail are separate nodes that can each match) — the over-count
 *     check. Maximum absorption must be 1.
 *
 * The UNCLASSIFIED counter proves only that no matched node was DISCARDED; the
 * per-ancestor table is what proves counted-once and placed-correctly.
 *
 * WHAT A GREEN RUN MEANS, and what it does not: the expected constants below
 * ARE the card's published numbers, so this gate and the card CANNOT DISAGREE —
 * if the file changes, the counts change, and the only way to make the gate
 * pass is to update the constants, which are the numbers the card cites. It
 * therefore CANNOT DISPROVE the card; it confirms that the INSTRUMENT and the
 * card agree, and that every matched node lands in exactly one bucket. ONLY A
 * FRESH MEASUREMENT can re-derive the truth about the file. A GREEN GATE MEANS
 * THE INSTRUMENT AND THE CARD AGREE — NOT THAT THE FILE IS UNCHANGED.
 *
 * When a count changes, RE-READ THE CLAIM, do not just re-tabulate the
 * numbers: a new `blocker-probe` site that is a READ where the old ones were
 * EMITS is a different fact about the doctor, not a different number.
 *
 * It exits non-zero on THREE conditions: an UNCLASSIFIED node (a matched node
 * that landed in no bucket — the most serious, it means the rule under-reached),
 * an OVER-COUNT (an ancestor absorbing more than one matched node), and any
 * COUNT MISMATCH against the expected 2/4/3/0/1.
 */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ts = require(join(dirname(fileURLToPath(import.meta.url)), '..', 'node_modules', 'typescript'));

const FILE = join(dirname(fileURLToPath(import.meta.url)), '..', 'lib', 'trdd-doctor.ts');
const NEEDLE = /blocker[-_]?probe/i;

const src = readFileSync(FILE, 'utf8');
const sf = ts.createSourceFile(FILE, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
const line = (n) => sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;

/** Nearest ancestor that classifies the node. */
function classify(node) {
  for (let q = node.parent; q; q = q.parent) {
    if (ts.isElementAccessExpression(q)) return { kind: 'READ', node: q };
    if (ts.isPropertyAssignment(q)) {
      const name = q.name.getText(sf);
      if (name === 'message' || name === 'rule') return { kind: 'EMIT', node: q, prop: name };
    }
  }
  return null;
}

/** Matched string/template nodes. A template is matched as ONE TemplateExpression
 *  when its concatenated text hits, or as its head when the head carries the match. */
const matched = [];
(function walk(n) {
  if (ts.isTemplateExpression(n)) {
    if (NEEDLE.test(n.getText(sf))) matched.push({ node: n, kind: 'TemplateExpression' });
  } else if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) {
    if (NEEDLE.test(n.getText(sf))) matched.push({ node: n, kind: ts.SyntaxKind[n.kind] });
  } else if (ts.isTemplateHead(n)) {
    if (NEEDLE.test(n.getText(sf))) matched.push({ node: n, kind: 'FirstTemplateToken' });
  }
  ts.forEachChild(n, walk);
})(sf);

const perAncestor = new Map();
const unclassified = [];
for (const m of matched) {
  const c = classify(m.node);
  if (!c) { unclassified.push(line(m.node)); continue; }
  const key = `${c.kind}:${line(c.node)}`;
  if (!perAncestor.has(key)) {
    perAncestor.set(key, { kind: c.kind, line: line(c.node), prop: c.prop, absorbed: 0, nodeKinds: [] });
  }
  const e = perAncestor.get(key);
  e.absorbed += 1;
  e.nodeKinds.push(m.kind);
}

/* Comment matches: a SET keyed by source position. This source scan is the
 * AUTHORITATIVE comment mechanism — the only one. A trivia walk was tried first
 * and removed: it reports 2 COMMENTS instead of 3, because a comment that
 * follows a closing brace is not the leading trivia of any node the walk
 * visits. One mechanism, one answer, no stated preference needed. */
const commentSet = new Map();
const re = /\/\/[^\n]*|\/\*[\s\S]*?\*\//g;

/* A comment that sits BETWEEN two statements is the trailing trivia of the
 * first and the leading trivia of the second, so a trivia walk reaches it
 * only when the right node is visited — and a leading-only walk misses the
 * ones that follow a closing brace. The reliable measure is therefore a
 * SINGLE SCAN OF THE SOURCE for comment tokens, with the AST used to
 * exclude the ones that are actually inside a string constant (a PATTERN
 * mentioning the needle is not a comment). The result is a set keyed by
 * source position, so a comment matched twice is counted once. */
const stringSpans = [];
(function walkStrings(n) {
  if (
    ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) ||
    ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n)
  ) {
    stringSpans.push([n.getStart(sf), n.getEnd()]);
  }
  ts.forEachChild(n, walkStrings);
})(sf);
const insideAString = (pos) => stringSpans.some(([a, b]) => pos >= a && pos < b);

{
  re.lastIndex = 0;
  let m;
  while ((m = re.exec(src))) {
    if (!NEEDLE.test(m[0])) continue;
    if (insideAString(m.index)) continue;
    const pos = m.index;
    if (!commentSet.has(pos)) {
      commentSet.set(pos, { line: src.slice(0, pos).split('\n').length, text: m[0].trim().replace(/\s+/g, ' ') });
    }
  }
}

const reads = [...perAncestor.values()].filter((e) => e.kind === 'READ');
const emits = [...perAncestor.values()].filter((e) => e.kind === 'EMIT');
const comments = [...commentSet.values()];
const maxAbsorbed = Math.max(0, ...[...perAncestor.values()].map((e) => e.absorbed));

for (const e of perAncestor.values()) {
  console.log(`  ${e.kind.padEnd(5)} L${e.line}${e.prop ? ` (${e.prop})` : ''}  absorbed=${e.absorbed}  nodeKinds=[${e.nodeKinds.join(', ')}]`);
}
for (const c of comments) console.log(`  COMMENT L${c.line}: ${c.text.slice(0, 90)}`);

console.log(`READS: ${reads.length}  EMITS: ${emits.length}  COMMENTS: ${comments.length}`);
console.log(`UNCLASSIFIED: ${unclassified.length}${unclassified.length ? ` (lines ${unclassified.join(', ')})` : ''}`);
console.log(`MAX ABSORPTION PER ANCESTOR: ${maxAbsorbed}  (must be 1)`);

// Exit non-zero on any violation, so this is usable as a gate.
//
// The EXPECTED COUNTS are asserted, not just printed. A gate that reports a
// number without checking it is a report, not a gate — and the failure mode
// this instrument exists to catch is COUNT DRIFT, which the first version of
// this script exhibited (2 COMMENTS instead of 3) and which would otherwise
// pass silently: 2 READS + 4 EMITS + 2 COMMENTS = 8, with 0 unclassified and
// max absorption 1, looks clean to a gate that only checks those two.
//
// A changed count is a SIGNAL TO UPDATE THE CARD, not a script bug: the card's
// table names these exact numbers and cites this script as its reproducer.
const EXPECTED = { reads: 2, emits: 4, comments: 3, unclassified: 0, maxAbsorbed: 1 };

const bad = [];
if (unclassified.length) bad.push(`${unclassified.length} unclassified node(s)`);
if (maxAbsorbed > 1) bad.push(`an ancestor absorbed ${maxAbsorbed} matched nodes`);
if (reads.length !== EXPECTED.reads) bad.push(`READS ${reads.length}, expected ${EXPECTED.reads}`);
if (emits.length !== EXPECTED.emits) bad.push(`EMITS ${emits.length}, expected ${EXPECTED.emits}`);
if (comments.length !== EXPECTED.comments) bad.push(`COMMENTS ${comments.length}, expected ${EXPECTED.comments}`);
if (maxAbsorbed !== EXPECTED.maxAbsorbed) bad.push(`MAX ABSORPTION ${maxAbsorbed}, expected ${EXPECTED.maxAbsorbed}`);

if (bad.length) {
  console.error(`FAIL: ${bad.join('; ')}`);
  console.error('A changed count is a SIGNAL TO UPDATE THE CARD — the card\'s table names these numbers.');
  process.exit(1);
}
console.log('OK: every matched node classified exactly once, and the counts match the card\'s table.');
