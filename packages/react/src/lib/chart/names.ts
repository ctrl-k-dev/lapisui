/**
 * Fits the category names of horizontal bars into the space beside the plot,
 * and tells how much room a label needs.
 * Widths are estimates, so a server and a browser break a name at the same
 * places. No React here, and nothing of the library that draws the charts.
 */

/** Average widths in the 12px interface font, in pixels. The axis is measured after, so a miss cuts nothing off. */
const NARROW = 4
const AVERAGE = 7
const CAPITAL = 9
const WIDE = 12

const IS_NARROW = /^[\sfijlrtI1.,:;!|'`/\\()[\]]/
const IS_CAPITAL = /^[\p{Lu}mw@%]/u
/** East Asian characters and emoji. */
const IS_WIDE =
  /^[\p{Script=Han}\p{Script=Hangul}\u3000-\u30ff\uff01-\uff60\p{Extended_Pictographic}\p{Regional_Indicator}…]/u
/** Never first on a line: closing punctuation, small kana, the long vowel mark and the ellipsis. */
const IS_TAIL = /^[、。，．！？：；」』）】〉》ぁぃぅぇぉっゃゅょァィゥェォッャュョー…]/

/** One visible character, which can be several code points: an emoji, or a letter with its accents. */
type Glyph = { text: string; width: number }

const segmenter = /* @__PURE__ */ new Intl.Segmenter(undefined, { granularity: "grapheme" })

const toGlyphs = (text: string): Glyph[] =>
  Array.from(segmenter.segment(text), ({ segment }) => ({
    text: segment,
    width: IS_NARROW.test(segment)
      ? NARROW
      : IS_WIDE.test(segment)
        ? WIDE
        : IS_CAPITAL.test(segment)
          ? CAPITAL
          : AVERAGE,
  }))

/** About how wide a label on one line is, in pixels. */
export const textWidth = (text: string) => toGlyphs(text).reduce((sum, { width }) => sum + width, 0)

const ELLIPSIS: Glyph = { text: "…", width: WIDE }

/** Between words, and beside characters of scripts that are written without spaces. */
const canBreak = (before: Glyph, after: Glyph) =>
  after.text !== " " &&
  (before.text === " " || ((IS_WIDE.test(before.text) || IS_WIDE.test(after.text)) && !IS_TAIL.test(after.text)))

/** As many lines as it takes. A word breaks only where it is longer than a line. */
function wrap(glyphs: readonly Glyph[], width: number): string[] {
  const lines: string[] = []
  let start = 0
  let lastBreak = 0
  let used = 0
  const endLine = (end: number) => {
    lines.push(glyphs.slice(start, end).map(({ text }) => text).join(""))
    start = end
  }
  glyphs.forEach((glyph, index) => {
    if (index > 0 && canBreak(glyphs[index - 1]!, glyph)) lastBreak = index
    // A space may hang over the end of its line.
    while (glyph.text !== " " && index > start && used + glyph.width > width) {
      endLine(lastBreak > start ? lastBreak : index)
      used = glyphs.slice(start, index).reduce((sum, item) => sum + item.width, 0)
    }
    used += glyph.width
  })
  endLine(glyphs.length)
  return lines
}

/** Letters a cut may leave of a word. Fewer say nothing. */
const MIN_STUB = 4

/** How many glyphs a cut leaves of the word next to it. `end` is where the cut is, `step` points away from it. */
function stubLength(glyphs: readonly Glyph[], end: number, step: 1 | -1): number {
  const isLetter = (index: number) => index >= 0 && index < glyphs.length && !/[\s\u00a0]/.test(glyphs[index]!.text)
  // The cut is between two words, or in a script without spaces.
  if (!isLetter(end - step) || !isLetter(end) || IS_WIDE.test(glyphs[end]!.text)) return 0
  let length = 0
  while (isLetter(end + length * step)) length++
  // Of the first or last word, a stub is better than nothing.
  return length < MIN_STUB && glyphs[end + length * step] ? length : 0
}

/**
 * A name on at most `maxLines` lines of about `width` pixels. One that doesn't
 * fit loses its middle: names in a ranking often share their start or their
 * end, and would look the same without the other one. A line that ends between
 * two words keeps the space, so the lines join up to the text.
 */
export function fitName(name: string, width: number, maxLines: number): string[] {
  // No-break spaces stay.
  const glyphs = toGlyphs(name.trim().replace(/[^\S\u00a0\u202f]+/g, " "))
  const lines = wrap(glyphs, width)
  if (lines.length <= maxLines) return lines

  // Only as many as could fit, so a very long name costs no more.
  let kept = Math.min(glyphs.length - 1, Math.floor((width * maxLines) / NARROW))
  for (; kept > 0; kept--) {
    const headEnd = Math.ceil(kept / 2)
    const tailStart = glyphs.length - Math.floor(kept / 2)
    const head = glyphs.slice(0, headEnd - stubLength(glyphs, headEnd - 1, -1))
    const tail = glyphs.slice(tailStart + stubLength(glyphs, tailStart, 1))
    const cut = wrap(
      [...head, ELLIPSIS, ...tail].filter(
        // No space beside the ellipsis.
        ({ text }, index, all) => text !== " " || (all[index - 1] !== ELLIPSIS && all[index + 1] !== ELLIPSIS)
      ),
      width
    )
    if (cut.length <= maxLines) return cut
  }
  return [ELLIPSIS.text]
}
