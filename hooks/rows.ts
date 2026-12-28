// The prompt box's rows as Claude Code wraps them (wrap-ansi's rule: hard, untrimmed),
// so that a move up or down goes by what is on screen, not by the draft's own lines.

const isWide = (c: number) =>
  (c >= 0x1100 && c <= 0x115f) || (c >= 0x2e80 && c <= 0x303e) || (c >= 0x3041 && c <= 0xa4cf) ||
  (c >= 0xac00 && c <= 0xd7a3) || (c >= 0xf900 && c <= 0xfaff) || (c >= 0xfe30 && c <= 0xfe6f) ||
  (c >= 0xff00 && c <= 0xff60) || (c >= 0xffe0 && c <= 0xffe6) || (c >= 0x1f300 && c <= 0x1faff) ||
  (c >= 0x20000 && c <= 0x3fffd)

const charWidth = (char: string) =>
  /^[\p{Mn}\p{Me}\p{Cf}]/u.test(char) ? 0 : isWide(char.codePointAt(0) ?? 0) ? 2 : 1

const widthOf = (text: string) => {
  let n = 0
  for (const char of text) n += charWidth(char)
  return n
}

/** Offsets into `text` at which each row starts, `columns` cells wide. */
export const rowStarts = (text: string, columns: number): number[] => {
  const starts: number[] = []
  let at = 0
  for (const line of text.split('\n')) {
    starts.push(at)
    let used = 0
    line.split(' ').forEach((word, i) => {
      const push = () => {
        starts.push(at)
        used = 0
      }
      if (i > 0) {
        if (used >= columns) push()
        at += 1
        used += 1
      }
      const width = widthOf(word)
      if (width > columns) {
        const here = 1 + Math.floor((width - (columns - used) - 1) / columns)
        if (Math.floor((width - 1) / columns) < here) push()
        for (const char of word) {
          const w = charWidth(char)
          if (used + w > columns) push()
          at += char.length
          used += w
        }
        return
      }
      if (used + width > columns && used > 0 && width > 0) push()
      at += word.length
      used += width
    })
    at += 1
  }
  return starts
}

/** The rows: where each starts, where its first drawn character is, and its last caret place. */
const rowsOf = (text: string, columns: number) => {
  const starts = rowStarts(text, columns)
  return starts.map((start, i) => {
    const following = starts[i + 1]
    // The place after a row's last character is already the next row's start, so its last
    // place is before its newline or, where it wraps, before its last character.
    const end = following === undefined ? text.length : following - 1
    // Spaces that lead a wrapped row are not drawn; at a line's own start they are.
    let shown = start
    if (start > 0 && text[start - 1] !== '\n') while (shown < end && text[shown] === ' ') shown += 1
    return { start, shown, end }
  })
}

const rowAt = (rows: { start: number }[], head: number) => {
  let row = rows.length - 1
  while (row > 0 && (rows[row]?.start ?? 0) > head) row -= 1
  return row
}

/** Where the caret lands one row up or down, aiming for `goal` cells; past the first or last row, the draft's end. */
export const moveRow = (text: string, head: number, isUp: boolean, columns: number, goal?: number) => {
  const rows = rowsOf(text, columns)
  const row = rowAt(rows, head)
  const column = goal ?? widthOf(text.slice(rows[row]?.shown ?? 0, head))
  const to = rows[isUp ? row - 1 : row + 1]
  if (!to) return { head: isUp ? 0 : text.length, column }

  let at = to.shown
  let used = 0
  for (const char of text.slice(to.shown, to.end)) {
    if (used + charWidth(char) > column) break
    at += char.length
    used += charWidth(char)
  }
  return { head: at, column }
}

/** The start or the end of the row the caret is on. */
export const rowEdge = (text: string, head: number, isStart: boolean, columns: number) => {
  const rows = rowsOf(text, columns)
  const row = rows[rowAt(rows, head)]
  return isStart ? (row?.shown ?? 0) : (row?.end ?? text.length)
}
