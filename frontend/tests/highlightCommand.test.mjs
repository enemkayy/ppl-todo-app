/** Verify the console's presentation fragments and exact preservation of draft text. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { highlightCommand } from '../src/utils/highlightCommand.js';

/** Compare only colored fragments while checking that the complete draft round-trips. */
function assertColors(command, expected) {
  const fragments = highlightCommand(command);
  assert.equal(fragments.map(({ value }) => value).join(''), command);
  assert.deepEqual(fragments.filter(({ category }) => category).map(({ value, category }) => [value, category]), expected);
}

test('colors all eight complete command names', () => {
  for (const command of ['add', 'list', 'show', 'edit', 'done', 'reopen', 'remove', 'filter']) {
    assertColors(command, [[command, 'command']]);
  }
});

test('colors priorities, both deadline forms, and adjacent tags', () => {
  assertColors('add "Study PPL" @high in 3d #school#ppl', [
    ['add', 'command'], ['"Study PPL"', 'string'], ['@high', 'priority'],
    ['in', 'deadline'], ['3d', 'deadline'], ['#school', 'tag'], ['#ppl', 'tag'],
  ]);
  assertColors('add"Study PPL" @low in 1w', [
    ['add', 'command'], ['"Study PPL"', 'string'], ['@low', 'priority'], ['in', 'deadline'], ['1w', 'deadline'],
  ]);
  assertColors('add "Study PPL" @medium due 2027-01-20 #Group_1-a', [
    ['add', 'command'], ['"Study PPL"', 'string'], ['@medium', 'priority'],
    ['due', 'deadline'], ['2027-01-20', 'deadline'], ['#Group_1-a', 'tag'],
  ]);
});

test('colors status keywords, IDs, and complete clear modifiers', () => {
  assertColors('filter pending @high', [['filter', 'command'], ['pending', 'status'], ['@high', 'priority']]);
  assertColors('filter completed', [['filter', 'command'], ['completed', 'status']]);
  assertColors('  edit 0012 no\tdue no  tags  ', [
    ['edit', 'command'], ['0012', 'id'], ['no', 'deadline'], ['due', 'deadline'], ['no', 'tag'], ['tags', 'tag'],
  ]);
  assertColors('show 9007199254740992', [['show', 'command'], ['9007199254740992', 'id']]);
});

test('colors IDs before spaced and compact clear modifiers', () => {
  for (const space of ['', ' ']) {
    assertColors('edit 1' + space + 'no due', [
      ['edit', 'command'], ['1', 'id'], ['no', 'deadline'], ['due', 'deadline'],
    ]);
    assertColors('edit 12' + space + 'no tags', [
      ['edit', 'command'], ['12', 'id'], ['no', 'tag'], ['tags', 'tag'],
    ]);
  }
});

test('leaves partial, unknown, and case-mismatched fragments plain', () => {
  for (const command of ['ad', 'LIST', 'removeLater', 'someoneadd', 'pending-ish', 'đadd', '@highish',
    '@HIGH', '@urgent', '#', '#9tag', '#ſchool', '3dx', '2027-01-', '12oops', 'no ta', 'no', 'tags']) {
    assertColors(command, []);
  }
  for (const draft of ['edit 1no', 'edit 12no ta', 'edit 12no tagsExtra', 'edit 12no due-date']) {
    assertColors(draft, [['edit', 'command']]);
  }
});

test('keeps Unicode, escapes, and keywords inside titles together', () => {
  const title = JSON.stringify('Café 🗓 加油 العربية "list pending" \\ @high due 2027-01-20 #tags');
  assertColors(' \tadd ' + title + ' \t@medium  ', [['add', 'command'], [title, 'string'], ['@medium', 'priority']]);
  assertColors('add "list pending @high #school', [['add', 'command']]);
  assertColors(String.raw`add "bad \q filter pending"`, [['add', 'command']]);
  assertColors('add "unfinished \\', [['add', 'command']]);
});

test('preserves empty text and whitespace', () => {
  assert.deepEqual(highlightCommand(''), []);
  assert.deepEqual(highlightCommand('  \t  '), [{ value: '  \t  ', category: null }]);
});

test('provides colors even when recognized fragments make an invalid command', () => {
  assertColors('list @high', [['list', 'command'], ['@high', 'priority']]);
  assertColors('add "" due 2027-02-31', [
    ['add', 'command'], ['""', 'string'], ['due', 'deadline'], ['2027-02-31', 'deadline'],
  ]);
});
