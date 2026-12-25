/** What a hashtag's name may hold: letters of any language, digits, `_` and emoji. */
const CHARS =
  '\\p{L}\\p{M}\\p{N}_\\p{Extended_Pictographic}\\u{1F1E6}-\\u{1F1FF}\\u{1F3FB}-\\u{1F3FF}\\u200d\\ufe0f'
const TAG = `#[${CHARS}]+`
const START = '(?:^|\\s)'

/** Letters typed after `#` before hashtags are suggested. */
export const HASHTAG_QUERY_MIN = 1

export type ActiveHashtag = {
  /** Where its `#` is. */
  start: number
  end: number
  /** What was typed after `#`, up to the caret. */
  query: string
}

const BEFORE_CARET = new RegExp(`#([${CHARS}]*)$`, 'u')
const AFTER_CARET = new RegExp(`^[${CHARS}]*`, 'u')

/** The hashtag the caret is in or right after, or null. */
export function activeHashtag(text: string, caret: number): ActiveHashtag | null {
  const before = BEFORE_CARET.exec(text.slice(0, caret))
  if (!before) return null
  const rest = AFTER_CARET.exec(text.slice(caret))?.[0].length ?? 0
  return { start: before.index, end: caret + rest, query: before[1] ?? '' }
}

/** Puts `#name ` in place of the hashtag being typed, apart from what stands before it. */
export function insertHashtag(
  text: string,
  active: ActiveHashtag,
  name: string,
): { text: string; caret: number } {
  const before = text.slice(0, active.start)
  const after = text.slice(active.end)
  const head = `${before}${before && !/\s$/u.test(before) ? ' ' : ''}#${name}`
  // A space or line break already there is enough.
  return {
    text: `${head}${/^\s/u.test(after) ? '' : ' '}${after}`,
    caret: head.length + 1,
  }
}

/** Puts a bare `#` at the caret, ready for a name, apart from what stands before it. */
export function startHashtag(text: string, caret: number): { text: string; caret: number } {
  const before = text.slice(0, caret)
  const head = `${before}${before && !/\s$/u.test(before) ? ' ' : ''}#`
  const after = text.slice(caret)
  return { text: `${head}${after && !/^\s/u.test(after) ? ' ' : ''}${after}`, caret: head.length }
}

const plain = (text: string) =>
  text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd')

/** Whether a name starts with what was typed, whatever its capitals and Vietnamese marks. */
export const startsLike = (name: string, typed: string): boolean =>
  plain(name).startsWith(plain(typed))

const RECOGNISED = new RegExp(`(?<=${START})(${TAG})(?=\\s|$)`, 'gu')

/** The caption in pieces, with the hashtags TikTok will recognise marked. */
export function hashtagParts(text: string): Array<{ text: string; hashtag: boolean }> {
  // Splitting on one group puts every match at an odd place.
  return text.split(RECOGNISED).map((part, index) => ({ text: part, hashtag: index % 2 === 1 }))
}

const TOUCHING = new RegExp(`${START}${TAG}(?=[^\\s${CHARS}])`, 'u')

/** Whether a hashtag touches another one or a punctuation mark: TikTok may not recognise it. */
export const hasTouchingHashtag = (text: string): boolean => TOUCHING.test(text)

const TOGETHER = new RegExp(`(?<=${START}(?:${TAG})+)#(?=[${CHARS}])`, 'gu')
const LIST_MARKS = new RegExp(`(?<=${START}(?:${TAG}[,;.]*)*${TAG})[,;.]+(?=\\s*(?:#|$))`, 'gmu')
const TOUCHED = new RegExp(`(?<=${START}${TAG})(?=[^\\s${CHARS}])`, 'gu')

/** Sets hashtags apart: `#a#b` and `#a, #b` become `#a #b`, `#a!` becomes `#a !`. */
export function setHashtagsApart(text: string): string {
  return text
    .replace(LIST_MARKS, (_, offset: number, whole: string) =>
      /^[,;.]+#/u.test(whole.slice(offset)) ? ' ' : '',
    )
    .replace(TOGETHER, ' #')
    .replace(TOUCHED, ' ')
}

/** Posts as TikTok writes them, in every language: `494.6K`, `45.0M`, `3.7B`. */
export function formatPostCount(count: number): string {
  for (const [size, unit] of [
    [1e9, 'B'],
    [1e6, 'M'],
    [1e3, 'K'],
  ] as const) {
    // From where it rounds up, so 999,960 reads `1.0M` and not `1000.0K`.
    if (count >= size * 0.99995) return `${(count / size).toFixed(1)}${unit}`
  }
  return String(count)
}
