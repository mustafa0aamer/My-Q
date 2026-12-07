const ARABIC_CHAR_GLOBAL =
  /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/g
const LATIN_CHAR_GLOBAL = /[A-Za-z]/g
const FIRST_STRONG_ARABIC =
  /^[^\p{L}]*[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/u

/**
 * Single technical word/atom inside an Arabic sentence:
 * - Supports curly/straight apostrophes inside words (e.g. Smith’s)
 * - Supports internal dots/slashes/operators when followed by word chars (e.g. q.mydomain.com, Node.js, w_i/p_i, w=1, p=0.25h, C++, O(1))
 * - Intentionally avoids swallowing trailing sentence punctuation (like a final period `.` or comma `,` at the end of a clause)
 */
const LTR_CORE_WORD =
  "(?:[A-Za-z][A-Za-z0-9_+\\-^'=’‘*]*(?:[./:][A-Za-z0-9_+\\-^'=’‘*]+)*|\\d+(?:\\.\\d+)?\\s*[=/]\\s*\\d+(?:\\.\\d+)?(?:\\s*=\\s*\\d+(?:\\.\\d+)?)?)"

const LTR_PAREN_SUFFIX = "(?:\\s*\\([A-Za-z0-9_./+\\-:,^'=’‘*\\s]+\\))?"

const LTR_CONNECTOR = "(?:\\s+(?:&|\\/|\\+|vs\\.?|->|=|-)\\s+|\\s+)"

const EMBEDDED_LTR_TOKEN_IN_RTL = new RegExp(
  `(?:https?:\\/\\/\\S+|${LTR_CORE_WORD}${LTR_PAREN_SUFFIX}(?:${LTR_CONNECTOR}${LTR_CORE_WORD}${LTR_PAREN_SUFFIX})*)`,
  'g',
)

const EMBEDDED_RTL_TOKEN_IN_LTR =
  /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]+(?:\s+[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]+)*/g

export type TextDir = 'rtl' | 'ltr'

export function detectParagraphDirection(
  text: string,
  fallback: TextDir = 'rtl',
): TextDir {
  if (!text) return fallback

  const arabicMatches = text.match(ARABIC_CHAR_GLOBAL)
  const latinMatches = text.match(LATIN_CHAR_GLOBAL)
  const arabicCount = arabicMatches ? arabicMatches.length : 0
  const latinCount = latinMatches ? latinMatches.length : 0

  if (arabicCount === 0 && latinCount === 0) return fallback
  if (arabicCount > 0 && latinCount === 0) return 'rtl'
  if (latinCount > 0 && arabicCount === 0) return 'ltr'

  if (FIRST_STRONG_ARABIC.test(text)) {
    return 'rtl'
  }

  const ratio = arabicCount / (arabicCount + latinCount)
  if (arabicCount >= 2 && ratio >= 0.2) {
    return 'rtl'
  }

  return 'ltr'
}

export interface BidiSegment {
  text: string
  isolatedDir: TextDir | null
}

export function segmentMixedLine(
  line: string,
  baseDir: TextDir,
): BidiSegment[] {
  if (!line) return [{ text: '', isolatedDir: null }]

  const pattern =
    baseDir === 'rtl' ? EMBEDDED_LTR_TOKEN_IN_RTL : EMBEDDED_RTL_TOKEN_IN_LTR
  const isolatedDir: TextDir = baseDir === 'rtl' ? 'ltr' : 'rtl'

  const segments: BidiSegment[] = []
  let lastIndex = 0

  for (const match of line.matchAll(pattern)) {
    const start = match.index ?? 0
    const token = match[0]
    if (start > lastIndex) {
      segments.push({
        text: line.slice(lastIndex, start),
        isolatedDir: null,
      })
    }
    segments.push({
      text: token,
      isolatedDir,
    })
    lastIndex = start + token.length
  }

  if (lastIndex < line.length) {
    segments.push({
      text: line.slice(lastIndex),
      isolatedDir: null,
    })
  }

  return segments.length > 0 ? segments : [{ text: line, isolatedDir: null }]
}
