const WHITESPACE_PATTERN = /\s/u
const BASIC_CJK_PATTERN = /[\u4e00-\u9fff]/u
const LATIN_LETTER_PATTERN = /\p{Script=Latin}/u
const ARABIC_DIGIT_PATTERN = /[0-9]/u
const PUNCTUATION_PATTERN = /\p{Punctuation}/u
const WORD_OR_PHRASE_PATTERN = /[\p{L}\p{M}]+(?:['’-][\p{L}\p{M}]+)*/gu

export function calculateTextStats (text) {
  const value = String(text || '')
  let totalCharacters = 0
  let effectiveCharacters = 0
  let basicCjkCharacters = 0
  let latinLetters = 0
  let arabicDigits = 0
  let punctuationMarks = 0
  let nonEmptyLines = 0
  let lineHasContent = false
  let pendingCarriageReturn = false

  // 在一次支持 Unicode 的遍历中同时统计字符分类和非空行数；对高频 ASCII 与
  // CJK 基本汉字使用整数码点快路径，避免逐字符分配字符串和反复执行正则。
  for (let index = 0; index < value.length;) {
    const code = value.codePointAt(index)
    index += code > 0xffff ? 2 : 1
    totalCharacters += 1

    if (pendingCarriageReturn) {
      pendingCarriageReturn = false
      if (code === 10) continue
    }

    if (code === 13 || code === 10) {
      if (lineHasContent) nonEmptyLines += 1
      lineHasContent = false
      pendingCarriageReturn = code === 13
      continue
    }

    if (code < 128) {
      if (code === 32 || code === 9 || code === 11 || code === 12) continue
      effectiveCharacters += 1
      lineHasContent = true
      if ((code >= 65 && code <= 90) || (code >= 97 && code <= 122)) {
        latinLetters += 1
        continue
      }
      if (code >= 48 && code <= 57) {
        arabicDigits += 1
        continue
      }
    } else if (code >= 0x4e00 && code <= 0x9fff) {
      effectiveCharacters += 1
      lineHasContent = true
      basicCjkCharacters += 1
      continue
    }

    const character = String.fromCodePoint(code)
    if (code >= 128 && !WHITESPACE_PATTERN.test(character)) {
      effectiveCharacters += 1
      lineHasContent = true
    }
    if (code >= 128 && BASIC_CJK_PATTERN.test(character)) basicCjkCharacters += 1
    if (LATIN_LETTER_PATTERN.test(character)) latinLetters += 1
    if (ARABIC_DIGIT_PATTERN.test(character)) arabicDigits += 1
    if (PUNCTUATION_PATTERN.test(character)) punctuationMarks += 1
  }

  if (lineHasContent) nonEmptyLines += 1

  let wordsAndPhrases = 0
  WORD_OR_PHRASE_PATTERN.lastIndex = 0
  while (WORD_OR_PHRASE_PATTERN.exec(value)) wordsAndPhrases += 1
  WORD_OR_PHRASE_PATTERN.lastIndex = 0

  return {
    totalCharacters,
    effectiveCharacters,
    basicCjkCharacters,
    wordsAndPhrases,
    latinLetters,
    arabicDigits,
    punctuationMarks,
    nonEmptyLines
  }
}
