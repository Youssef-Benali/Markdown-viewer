/**
 * Round-trip fidelity test for the Markdown Viewer core.
 *
 * Run with: node test/round-trip.mjs
 *
 * The browser module is an IIFE with no top-level DOM access, so importing it
 * in Node publishes globalThis.MarkdownViewerCore without starting the UI.
 */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

await import('../client.js');
const Core = globalThis.MarkdownViewerCore;
assert.ok(Core, 'client.js must publish MarkdownViewerCore');

const here = dirname(fileURLToPath(import.meta.url));
const fixture = await readFile(join(here, 'fixture.md'), 'utf8');

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log('ok - ' + name);
}

function lineDiffCount(before, after) {
  const a = before.split('\n');
  const b = after.split('\n');
  let first = 0;
  while (first < a.length && first < b.length && a[first] === b[first]) first += 1;
  let lastA = a.length - 1;
  let lastB = b.length - 1;
  while (lastA >= first && lastB >= first && a[lastA] === b[lastB]) {
    lastA -= 1;
    lastB -= 1;
  }
  return Math.max(lastA - first + 1, lastB - first + 1);
}

const doc = Core.parseDocument(fixture);
const intro = doc.blocks.find((block) => block.type === 'paragraph' && block.text.startsWith('Intro paragraph'));
assert.ok(intro, 'fixture must contain the intro paragraph');

check('every block maps back to its exact source range', () => {
  for (const block of doc.blocks) {
    assert.equal(doc.body.slice(block.start, block.end), block.text);
    assert.ok(block.end >= block.start);
  }
  for (let index = 1; index < doc.blocks.length; index += 1) {
    assert.ok(doc.blocks[index - 1].end <= doc.blocks[index].start, 'blocks must not overlap');
  }
});

check('serializing the parsed document is byte-identical to the source', () => {
  assert.equal(Core.recreateSource(doc), fixture);
});

check('frontmatter, table, code, list and blockquote are recognized', () => {
  assert.equal(doc.blocks[0].type, 'frontmatter');
  assert.equal(doc.blocks[0].entries[0].key, 'title');
  assert.ok(doc.blocks.some((block) => block.type === 'table'));
  const code = doc.blocks.find((block) => block.type === 'code');
  assert.equal(code.language, 'js');
  assert.ok(code.code.includes('const answer = 42;'));
  const quote = doc.blocks.find((block) => block.type === 'quote');
  assert.ok(quote.quote.includes('A quote line.'));
  assert.ok(doc.blocks.filter((block) => block.type === 'listItem').length >= 5);
  assert.ok(doc.blocks.some((block) => block.type === 'listItem' && block.checked === false));
  assert.ok(doc.blocks.some((block) => block.type === 'listItem' && block.checked === true));
});

check('editing one block leaves every byte outside its range untouched', () => {
  const prefix = doc.bom + doc.body.slice(0, intro.start);
  const suffix = doc.body.slice(intro.end);
  const edited = Core.replaceBlockSource(doc, intro.index, 'Intro paragraph replaced with **new** text.');
  assert.ok(edited.startsWith(prefix));
  assert.ok(edited.endsWith(suffix));
  assert.equal(lineDiffCount(fixture, edited), 1, 'exactly one source line should differ');
});

check('editing one block leaves every other block object identical', () => {
  const editedSource = Core.replaceBlockSource(doc, intro.index, 'A different paragraph.');
  const edited = Core.parseDocument(editedSource);
  assert.equal(edited.blocks.length, doc.blocks.length);
  for (let index = 0; index < doc.blocks.length; index += 1) {
    if (index === intro.index) continue;
    assert.equal(edited.blocks[index].text, doc.blocks[index].text);
  }
});

check('CRLF files keep CRLF outside the edited block', () => {
  const crlf = fixture.replace(/\n/g, '\r\n');
  const crlfDoc = Core.parseDocument(crlf);
  assert.equal(Core.detectEol(crlfDoc.body), '\r\n');
  const target = crlfDoc.blocks.find((block) => block.type === 'paragraph' && block.text.startsWith('Closing'));
  const edited = Core.replaceBlockSource(crlfDoc, target.index, 'Closing paragraph changed.');
  assert.equal(edited.replace(/\r\n/g, '').includes('\n'), false, 'no lone LF may appear');
  assert.ok(edited.startsWith(crlfDoc.bom + crlfDoc.body.slice(0, target.start)));
  assert.ok(edited.endsWith(crlfDoc.body.slice(target.end)));
});

check('a file without a final newline keeps that property', () => {
  const source = fixture.replace(/\n$/, '');
  const parsed = Core.parseDocument(source);
  const last = parsed.blocks[parsed.blocks.length - 1];
  const edited = Core.replaceBlockSource(parsed, last.index, 'Last line changed.');
  assert.equal(edited.endsWith('\n'), false);
});

check('adding a block preserves the existing blocks and separates with a blank line', () => {
  const added = Core.insertBlockSource(doc, intro.index, 'Added block.');
  const parsed = Core.parseDocument(added);
  assert.ok(parsed.blocks.some((block) => block.text === 'Added block.'));
  const expected = doc.blocks.map((block) => block.text);
  const actual = parsed.blocks.map((block) => block.text).filter((text) => text !== 'Added block.');
  assert.deepEqual(actual, expected);
  assert.ok(added.includes('\n\nAdded block.\n\n'));
});

check('adding to an empty document writes a single paragraph', () => {
  const empty = Core.parseDocument('');
  const added = Core.insertBlockSource(empty, null, 'First paragraph.');
  const parsed = Core.parseDocument(added);
  assert.equal(parsed.blocks.length, 1);
  assert.equal(parsed.blocks[0].text, 'First paragraph.');
});

check('deleting a block leaves exactly one blank line between neighbours', () => {
  const deleted = Core.deleteBlockSource(doc, intro.index);
  assert.ok(deleted.includes('---\n\n# Round-trip fixture\n\n## List'));
  assert.equal(deleted.includes('Intro paragraph'), false);
});

check('moving a block swaps only that pair and keeps content intact', () => {
  const firstParagraph = doc.blocks.findIndex((block) => block.text.startsWith('Closing'));
  const previous = firstParagraph - 1;
  const moved = Core.moveBlockSource(doc, firstParagraph, -1);
  assert.ok(moved);
  const parsed = Core.parseDocument(moved);
  assert.equal(parsed.blocks[previous].text, doc.blocks[firstParagraph].text);
  assert.equal(parsed.blocks[firstParagraph].text, doc.blocks[previous].text);
});

check('splitting a paragraph at the caret creates two paragraphs', () => {
  const at = intro.text.indexOf('with');
  const split = Core.splitBlockSource(doc, intro.index, at, intro.text);
  const parsed = Core.parseDocument(split);
  const paragraphs = parsed.blocks.filter((block) => block.type === 'paragraph');
  assert.ok(paragraphs.some((block) => block.text.startsWith('Intro paragraph')));
  assert.ok(paragraphs.some((block) => block.text.startsWith('with')));
});

check('toggling a task flips exactly one marker', () => {
  const task = doc.blocks.find((block) => block.type === 'listItem' && block.checked === false);
  const toggled = Core.toggleTaskSource(doc, task.index);
  assert.ok(toggled.includes('- [x] task item'));
  assert.equal(toggled.includes('- [ ] task item'), false);
});

check('replacing a final block without a newline keeps the prefix byte-identical', () => {
  const source = '# Title\n\nFinal line.';
  const parsed = Core.parseDocument(source);
  const last = parsed.blocks[parsed.blocks.length - 1];
  const edited = Core.replaceBlockSource(parsed, last.index, 'Changed final line.');
  assert.equal(edited, '# Title\n\nChanged final line.');
});

console.log('\n' + passed + ' fidelity checks passed.');
