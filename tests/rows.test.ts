import { expect, test } from 'claude-code/testing'

import { moveRow, rowEdge } from '../hooks/rows'
import { LANDINGS } from './landings'

test('rows wrap where Claude Code wraps them', () => {
  for (const [columns, key, text, from, to] of LANDINGS) {
    expect(moveRow(text, from, key === 'up', columns).head).toBe(to)
  }
})

test('the column is kept across a shorter row', () => {
  const text = 'abcd\nx\nefgh'
  const first = moveRow(text, 10, true, 80)
  expect(first.head).toBe(6)
  expect(moveRow(text, first.head, true, 80, first.column).head).toBe(3)
})

test('past the first and last row are the ends of the draft', () => {
  expect(moveRow('one two', 3, true, 80).head).toBe(0)
  expect(moveRow('one two', 3, false, 80).head).toBe(7)
})

test('row ends', () => {
  expect(rowEdge('one\ntwo three', 8, true, 80)).toBe(4)
  expect(rowEdge('one\ntwo three', 8, false, 80)).toBe(13)
})
