import type { PromptEditInput, PromptEditResult } from 'claude-code'
import { expect, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'

const TEXT = 'hello big world'
const base = { origin: { kind: 'composer' }, text: TEXT } as const
const move = (cursor: number, to: number) =>
  ({ ...base, key: { key: 'left', shift: true }, cursor, start: to, end: to, inputText: '' }) as const
const type = (cursor: number, inputText: string) =>
  ({ ...base, key: { key: inputText }, cursor, start: cursor, end: cursor, inputText }) as const

// The kit raises `prompt.edit` but does not type it.
const edit = ($: Engine, e: PromptEditInput) =>
  ($.prompt as unknown as { edit: (e: PromptEditInput) => Promise<PromptEditResult> }).edit(e)

// Stands for the engine: the edit applied to the draft.
const engine = (_: unknown, e: { text: string; start: number; end: number; inputText: string }) => ({
  text: e.text.slice(0, e.start) + e.inputText + e.text.slice(e.end),
  cursor: e.start + e.inputText.length,
})

test('Shift+Left highlights, and typing replaces', async ($, on) => {
  on('prompt.edit', engine)
  await edit($, move(15, 14))
  const r = await edit($, move(14, 10))
  expect(r.decorations).toEqual([{ start: 10, end: 15, backgroundColor: 'selectionBg' }])
  expect(await edit($, type(10, 'X'))).toEqual({ text: 'hello big X', cursor: 11 })
})

test('a move without Shift drops the selection', async ($, on) => {
  on('prompt.edit', engine)
  await edit($, move(15, 10))
  await edit($, { ...move(10, 9), key: { key: 'home' } })
  expect((await edit($, type(9, 'X'))).text).toBe('hello bigX world')
})

test('a bracket replaces the selection by default', async ($, on) => {
  on('prompt.edit', engine)
  await edit($, move(15, 10))
  expect((await edit($, type(10, '('))).text).toBe('hello big (')
})

test('with wrap on, a bracket goes around it', { options: { wrap: true } }, async ($, on) => {
  on('prompt.edit', engine)
  await edit($, move(15, 10))
  expect((await edit($, type(10, '('))).text).toBe('hello big (world)')
})
