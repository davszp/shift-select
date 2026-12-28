import type { PromptDecoration, Register } from 'claude-code'

import { moveRow, rowEdge } from './rows'

// The selection: from where Shift was first held (anchor) to the caret (head),
// good only while the draft still reads `text` and the caret stands at `head`.
// `column` is the one Alt+Shift+Up/Down aims for, kept across shorter lines.
type Range = { text: string; anchor: number; head: number; column?: number }

const MOVES = ['left', 'right', 'up', 'down', 'home', 'end']
const PAIRS: Record<string, string> = { '`': '`', '(': ')', '[': ']', '{': '}' }

const paint = (a: number, b: number): PromptDecoration[] =>
  a === b ? [] : [{ start: Math.min(a, b), end: Math.max(a, b), backgroundColor: 'selectionBg' }]

export const register: Register = (on, options) => {
  let range: Range | undefined
  // Cells a row of the prompt box holds; until the first drawing says, only newlines end a row.
  let columns = Number.POSITIVE_INFINITY

  // The prompt box itself tells no width. The band above it, in the same column, does:
  // its own width is the column's less 5, and the box wraps at the column's less 4.
  on('ui.render', { component: 'AbovePrompt' }, ($, e, next) => {
    if (e.surface === 'terminal') columns = e.props.bodyColumns + 1
    return next(e)
  })

  const selected = (text: string, cursor: number) => {
    if (!range || range.text !== text || range.head !== cursor) return undefined
    if (range.anchor === range.head) return undefined
    return {
      anchor: range.anchor,
      from: Math.min(range.anchor, range.head),
      to: Math.max(range.anchor, range.head),
    }
  }

  // Every caret move and edit in the prompt box comes through here.
  on('prompt.edit', async ($, e, next) => {
    const now = selected(e.text, e.cursor)
    range = undefined

    const isMove = e.start === e.end && e.inputText === ''
    if (isMove) {
      const r = await next(e)
      if (!e.key?.shift || !MOVES.includes(e.key.key)) return r
      const anchor = now ? now.anchor : e.cursor
      range = { text: r.text, anchor, head: r.cursor }
      return { ...r, decorations: [...(r.decorations ?? []), ...paint(anchor, r.cursor)] }
    }
    if (!now) return next(e)

    // One typed bracket or backtick goes around the selection, which stays selected.
    const close = options.wrap === true && e.key ? PAIRS[e.inputText] : undefined
    if (close) {
      const inner = e.text.slice(now.from, now.to)
      const r = await next({ ...e, start: now.from, end: now.to, inputText: e.inputText + inner + close })
      const anchor = now.from + 1
      const head = now.to + 1
      range = { text: r.text, anchor, head }
      return { ...r, cursor: head, decorations: [...(r.decorations ?? []), ...paint(anchor, head)] }
    }

    // Typing, pasting or deleting: the selection is what gets replaced.
    return next({ ...e, start: now.from, end: now.to })
  })

  // With Alt+Shift (Shift+Up/Down are Claude Code's effort level, and Ghostty keeps
  // Shift+Home/End): by row as wrapped on screen, and to the row's ends. With Ctrl+Shift:
  // to the draft's ends. Alt+A: all of it.
  on('ui.key', { component: 'Prompt', key: ['up', 'down', 'home', 'end', 'a'] }, async ($, e, next) => {
    const isAll = e.key === 'a' && e.meta && !e.ctrl && !e.shift
    const isRow = e.key !== 'a' && e.shift && e.meta && !e.ctrl
    const isEnd = (e.key === 'home' || e.key === 'end') && e.shift && e.ctrl && !e.meta
    if (!isAll && !isRow && !isEnd) return next(e)

    const { text, cursor } = await $.prompt.read()
    if (text === '') return next(e)

    const anchor = isAll ? 0 : (selected(text, cursor)?.anchor ?? cursor)
    const goal = range?.text === text && range.head === cursor ? range.column : undefined
    const to: { head: number; column?: number } = !isRow
      ? { head: e.key === 'home' ? 0 : text.length }
      : e.key === 'up' || e.key === 'down'
        ? moveRow(text, cursor, e.key === 'up', columns, goal)
        : { head: rowEdge(text, cursor, e.key === 'home', columns) }
    range = { text, anchor, ...to }
    await $.prompt.fill({ text, cursor: to.head, decorations: paint(anchor, to.head) })
    return {}
  })

  // Copy and cut.
  on('ui.key', { component: 'Prompt', key: ['c', 'x'] }, async ($, e, next) => {
    if (!range || !e.meta || e.ctrl || e.shift) return next(e)
    const { text, cursor } = await $.prompt.read()
    const now = selected(text, cursor)
    if (!now) return next(e)

    const isCut = e.key === 'x'
    // Not awaited: a key waits 50 ms at most, and a clipboard tool can take longer.
    void $.ui.copy({ text: text.slice(now.from, now.to), surface: 'terminal' }).then(async r => {
      if (!r.isCopied) return $.ui.toast(isCut ? 'Not cut: the clipboard could not be reached' : 'Not copied')
      if (!isCut) return
      const box = await $.prompt.read()
      if (box.text !== text) return
      range = undefined
      await $.prompt.fill({ text: text.slice(0, now.from) + text.slice(now.to), cursor: now.from })
    })
    return {}
  })

  // Keys that make no edit of their own, or a different one, over a selection.
  on(
    'ui.key',
    { component: 'Prompt', key: ['left', 'right', 'backspace', 'delete', 'escape'] },
    async ($, e, next) => {
      if (!range || e.shift || e.ctrl || e.meta) return next(e)
      const { text, cursor } = await $.prompt.read()
      const now = selected(text, cursor)
      if (!now) return next(e)

      if (e.key === 'escape') {
        range = undefined
        await $.prompt.fill({ text, cursor, decorations: [] })
        return {}
      }
      if (e.key === 'left' || e.key === 'right') {
        range = undefined
        await $.prompt.fill({ text, cursor: e.key === 'left' ? now.from : now.to, decorations: [] })
        return {}
      }
      // At an end of the draft these delete nothing, so no edit would come.
      const isIdle = e.key === 'backspace' ? cursor === 0 : cursor === text.length
      if (!isIdle) return next(e)
      range = undefined
      await $.prompt.fill({ text: text.slice(0, now.from) + text.slice(now.to), cursor: now.from })
      return {}
    },
  )
}
