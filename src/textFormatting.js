export const TEXT_FORMATTING_ACTIONS = Object.freeze([
  'reflowLines',
  'escapedBreaks',
  'removeHalfwidthSpaces',
  'ghostCharactersToSpaces',
  'removeMarkdown',
  'removeWhitespace',
  'removeBlankLines',
  'removeLinks',
  'spaceCjkLatin',
  'punctuationToCjk',
  'punctuationToLatin'
])

const EXTRA_LINE_BREAK_CHARACTERS = [0x0B, 0x0C, 0x85, 0x2028, 0x2029]
  .map(codePoint => String.fromCodePoint(codePoint))
  .join('')
const LINE_BREAK_CHARACTER_CLASS = `\\r\\n${EXTRA_LINE_BREAK_CHARACTERS}`
const LINE_BREAK_PATTERN = new RegExp(`\\r\\n|[${LINE_BREAK_CHARACTER_CLASS}]`, 'g')
const LINE_WITH_ENDING_PATTERN = new RegExp(`([^${LINE_BREAK_CHARACTER_CLASS}]*)(\\r\\n|[${LINE_BREAK_CHARACTER_CLASS}]|$)`, 'g')
const CJK_CHARACTER = /[\p{Script_Extensions=Han}\p{Script_Extensions=Hiragana}\p{Script_Extensions=Katakana}\p{Script_Extensions=Hangul}\p{Script_Extensions=Bopomofo}]/u
const LATIN_CHARACTER = /\p{Script_Extensions=Latin}/u
const LATIN_OR_NUMBER = /[\p{Script_Extensions=Latin}\p{Number}]/u
const MATHEMATICAL_LATIN = /[\u{1D400}-\u{1D7FF}]/u
const WORD_CHARACTER = /[\p{Letter}\p{Number}]/u
const MARK_CHARACTER = /(?:\p{Mark}|\u309B|\u309C|\uFE0E|\uFE0F)/u
const HORIZONTAL_WHITESPACE = /[\p{Zs}\t\uFEFF\u200B\u2060]/gu
const GHOST_CHARACTER_PATTERN = /[\u00A0\u00AD\u1680\u180E\u200B\u200C\u200E\u200F\u202A-\u202E\u202F\u205F\u2060-\u2064\u2066-\u2069\u3000\uFEFF]/gu
const BLANK_LINE = /^[\p{White_Space}\p{Default_Ignorable_Code_Point}]*$/u
const SPACE_SEPARATED_SCRIPT = /[\p{Script_Extensions=Latin}\p{Script_Extensions=Greek}\p{Script_Extensions=Cyrillic}\p{Script_Extensions=Armenian}\p{Script_Extensions=Hebrew}\p{Script_Extensions=Arabic}\p{Script_Extensions=Georgian}\p{Script_Extensions=Ethiopic}\p{Script_Extensions=Devanagari}\p{Script_Extensions=Bengali}\p{Script_Extensions=Gurmukhi}\p{Script_Extensions=Gujarati}\p{Script_Extensions=Oriya}\p{Script_Extensions=Tamil}\p{Script_Extensions=Telugu}\p{Script_Extensions=Kannada}\p{Script_Extensions=Malayalam}\p{Script_Extensions=Sinhala}]/u
const ASCII_PUNCTUATION = /^[!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~]$/
const TABLE_DELIMITER_LINE = /^ {0,3}(?:\|?[ \t]*:?-+:?[ \t]*(?:\|[ \t]*:?-+:?[ \t]*)+\|?|\|[ \t]*:?-+:?[ \t]*\|)[ \t]*$/
const THEMATIC_BREAK_LINE = /^ {0,3}(?:(?:\*[ \t]*){3,}|(?:-[ \t]*){3,}|(?:_[ \t]*){3,})$/
const SETEXT_UNDERLINE_LINE = /^ {0,3}(?:=+|-+)[ \t]*$/
const INLINE_HTML_TAG_PATTERN = /<\/?[A-Za-z][A-Za-z0-9-]*(?:\s+(?:[^<>"']|"[^"]*"|'[^']*')*)?\s*\/?>/g
const HTML_BR_TAG_PATTERN = /<br\s*\/?>/gi

function toText (text) {
  return String(text ?? '')
}

function normalizeLineBreaks (text) {
  return toText(text).replace(LINE_BREAK_PATTERN, '\n')
}

function isMarkCharacter (character) {
  if (!character) return false
  const code = character.charCodeAt(0)
  if (code < 0x0300) return false
  return MARK_CHARACTER.test(character)
}

function isCjkCharacter (character) {
  if (!character) return false
  const code = character.charCodeAt(0)
  if (code < 0x1100) return false
  if (code >= 0x4e00 && code <= 0x9fff) return true
  return CJK_CHARACTER.test(character) && WORD_CHARACTER.test(character)
}

function isLatinOrNumberCharacter (character) {
  if (!character) return false
  const code = character.charCodeAt(0)
  if ((code >= 48 && code <= 57) || (code >= 65 && code <= 90) || (code >= 97 && code <= 122)) return true
  if (code < 128 || (code >= 0x4e00 && code <= 0x9fff)) return false
  return (LATIN_OR_NUMBER.test(character) || MATHEMATICAL_LATIN.test(character)) &&
    WORD_CHARACTER.test(character) &&
    !isCjkCharacter(character)
}

function isLatinCharacter (character) {
  if (!character) return false
  const code = character.charCodeAt(0)
  if ((code >= 65 && code <= 90) || (code >= 97 && code <= 122)) return true
  if (code < 128 || (code >= 0x4e00 && code <= 0x9fff)) return false
  return LATIN_CHARACTER.test(character) && WORD_CHARACTER.test(character)
}

function isWordCharacter (character) {
  if (!character) return false
  const code = character.charCodeAt(0)
  if ((code >= 48 && code <= 57) || (code >= 65 && code <= 90) || (code >= 97 && code <= 122) || (code >= 0x4e00 && code <= 0x9fff)) return true
  if (code < 128) return false
  return WORD_CHARACTER.test(character)
}

function isSpaceSeparatedCharacter (character) {
  return isWordCharacter(character) &&
    (Boolean(character) && (/[\p{Number}]/u.test(character) || SPACE_SEPARATED_SCRIPT.test(character)))
}

function firstBaseCharacter (value) {
  for (const character of [...value]) {
    if (!isMarkCharacter(character)) return character
  }
  return ''
}

function lastBaseCharacter (value) {
  const characters = [...value]
  for (let index = characters.length - 1; index >= 0; index -= 1) {
    if (!isMarkCharacter(characters[index])) return characters[index]
  }
  return ''
}

function adjacentBaseCharacter (characters, index, step) {
  for (let cursor = index + step; cursor >= 0 && cursor < characters.length; cursor += step) {
    if (!isMarkCharacter(characters[cursor])) return characters[cursor]
  }
  return ''
}

function shouldSeparateWrappedWords (left, right) {
  const leftCharacter = lastBaseCharacter(left)
  const rightCharacter = firstBaseCharacter(right)
  return isSpaceSeparatedCharacter(leftCharacter) &&
    isSpaceSeparatedCharacter(rightCharacter) &&
    !isCjkCharacter(leftCharacter) &&
    !isCjkCharacter(rightCharacter)
}

function isBlankLine (line) {
  return BLANK_LINE.test(line)
}

function containsMarkdownStructure (text) {
  for (const line of normalizeLineBreaks(text).split('\n')) {
    if (/^\s{0,3}(`{3,}|~{3,})/.test(line)) return true
    if (/^(?: {4}|\t)\S/u.test(line)) return true
    if (/^\s{0,3}(?:#{1,6}(?:\s|$)|>\s?|[-+*]\s+|\d+[.)]\s+|(?:\*\s*){3,}|(?:_\s*){3,}|(?:-\s*){3,}|[=-]{2,}\s*$|\[[^\]]+\]:\s*\S|<\/?[A-Za-z])/u.test(line)) return true
    if (/^\s{0,3}\|.*\|\s*$/u.test(line)) return true
  }
  return false
}

function reflowLines (text, options = {}) {
  const normalized = normalizeLineBreaks(text)
  if (options.editorMode === 'code' || (options.editorMode === 'markdown' && containsMarkdownStructure(normalized))) {
    return normalized
  }
  const paragraphs = []
  let paragraph = []

  for (const rawLine of normalized.split('\n')) {
    if (isBlankLine(rawLine)) {
      if (paragraph.length) paragraphs.push(paragraph)
      paragraph = []
      continue
    }
    const line = rawLine.trim()
    if (line) paragraph.push(line)
  }
  if (paragraph.length) paragraphs.push(paragraph)

  return paragraphs
    .map(lines => lines.reduce((result, line) => {
      if (!result) return line
      return result + (shouldSeparateWrappedWords(result, line) ? ' ' : '') + line
    }, ''))
    .join('\n\n')
}

function convertEscapedBreaks (text) {
  const source = toText(text)
  let result = ''

  for (let index = 0; index < source.length;) {
    if (source[index] !== '\\') {
      result += source[index]
      index += 1
      continue
    }

    const slashStart = index
    while (source[index] === '\\') index += 1
    const slashCount = index - slashStart
    const isEscapedBreak = slashCount % 2 === 1
    let breakLength = 0
    if (isEscapedBreak && source[index] === 'r') {
      if (source[index + 1] === '\\' && source[index + 2] === 'n') breakLength = 3
      else breakLength = 1
    } else if (isEscapedBreak && source[index] === 'n') {
      breakLength = 1
    }

    if (breakLength) {
      result += '\\'.repeat(Math.floor(slashCount / 2))
      result += '\n'
      index += breakLength
    } else {
      result += '\\'.repeat(slashCount)
    }
  }
  return result
}

function removeWhitespace (text) {
  return toText(text).replace(HORIZONTAL_WHITESPACE, '')
}

function ghostCharactersToSpaces (text) {
  return toText(text).replace(GHOST_CHARACTER_PATTERN, ' ')
}

function removeHalfwidthSpaces (text) {
  return toText(text).replace(/ +/g, '')
}

function removeBlankLines (text) {
  return normalizeLineBreaks(text)
    .split('\n')
    .filter(line => !isBlankLine(line))
    .join('\n')
}

function createPlaceholderVault (sourceText) {
  let prefix = '\uE000MD'
  let attempt = 0
  while (sourceText.includes(prefix)) {
    attempt += 1
    prefix = `\uE000MD${attempt}_`
  }
  const values = []
  return {
    stash (value) {
      const token = `${prefix}${values.length}\uE001`
      values.push(value)
      return token
    },
    restore (value) {
      if (!values.length || !value.includes(prefix)) return value
      const pattern = new RegExp(`${prefix}(\\d+)\uE001`, 'g')
      return value.replace(pattern, (_, index) => values[Number(index)] ?? '')
    }
  }
}

function isNonCjkWordCharacter (character) {
  return Boolean(character) && isWordCharacter(character) && !isCjkCharacter(character)
}

function stripInlineEmphasis (text) {
  if (!text || !/[*_~=]/.test(text)) return text
  const runs = []
  for (let index = 0; index < text.length;) {
    const ch = text[index]
    if (ch !== '*' && ch !== '_' && ch !== '~' && ch !== '=') {
      index += 1
      continue
    }
    let end = index + 1
    while (end < text.length && text[end] === ch) end += 1
    const length = end - index
    if ((ch === '~' || ch === '=') && length !== 2) {
      index = end
      continue
    }
    const before = index > 0 ? text[index - 1] : ''
    const after = end < text.length ? text[end] : ''
    const afterIsSpace = !after || /\s/u.test(after)
    const beforeIsSpace = !before || /\s/u.test(before)
    let canOpen = !afterIsSpace
    let canClose = !beforeIsSpace
    if (ch === '_') {
      const beforeWord = isNonCjkWordCharacter(before)
      const afterWord = isNonCjkWordCharacter(after)
      const intraword = beforeWord && afterWord
      canOpen = !intraword && !afterIsSpace && !beforeWord
      canClose = !intraword && !beforeIsSpace && !afterWord
    }
    if (canOpen || canClose) {
      runs.push({
        char: ch,
        start: index,
        end,
        origLength: length,
        openLeft: length,
        closeLeft: length,
        removedPrefix: 0,
        removedSuffix: 0,
        canOpen,
        canClose
      })
    }
    index = end
  }
  if (runs.length < 2) return text

  const stack = []
  for (const closer of runs) {
    let remainingClose = closer.canClose ? closer.origLength : 0
    while (remainingClose > 0) {
      let matchIndex = -1
      for (let idx = stack.length - 1; idx >= 0; idx -= 1) {
        const candidate = stack[idx]
        if (candidate.char !== closer.char || candidate.remainingOpen <= 0) continue
        if (
          (closer.char === '*' || closer.char === '_') &&
          ((candidate.canOpen && candidate.canClose) || (closer.canOpen && closer.canClose)) &&
          (candidate.origLength + closer.origLength) % 3 === 0 &&
          (candidate.origLength % 3 !== 0 || closer.origLength % 3 !== 0)
        ) {
          continue
        }
        matchIndex = idx
        break
      }
      if (matchIndex < 0) break
      const opener = stack[matchIndex]
      const used = (closer.char === '~' || closer.char === '=')
        ? 2
        : (opener.remainingOpen >= 2 && remainingClose >= 2 ? 2 : 1)
      opener.removedSuffix += used
      opener.remainingOpen -= used
      closer.removedPrefix += used
      remainingClose -= used
      stack.length = opener.remainingOpen > 0 ? matchIndex + 1 : matchIndex
    }
    const leftoverForOpen = closer.origLength - closer.removedPrefix
    if (closer.canOpen && leftoverForOpen > 0) {
      closer.remainingOpen = leftoverForOpen
      stack.push(closer)
    }
  }

  let output = ''
  let cursor = 0
  for (const run of runs) {
    if (run.removedPrefix === 0 && run.removedSuffix === 0) continue
    output += text.slice(cursor, run.start)
    const keepStart = run.start + run.removedPrefix
    const keepEnd = Math.max(keepStart, run.end - run.removedSuffix)
    if (keepEnd > keepStart) output += text.slice(keepStart, keepEnd)
    cursor = run.end
  }
  return cursor === 0 ? text : output + text.slice(cursor)
}

function stripMarkdownLinksAndImages (text, referenceLabels = new Set()) {
  if (!text.includes('[')) return text
  const bracketEndings = buildDelimiterMap(text, '[', ']')
  const parenthesisEndings = buildDelimiterMap(text, '(', ')')
  const frames = [{ start: 0, end: text.length, index: 0, parts: [] }]
  while (frames.length) {
    const frame = frames[frames.length - 1]
    if (frame.index >= frame.end) {
      const completed = frame.parts.join('')
      frames.pop()
      if (!frames.length) return completed
      frames[frames.length - 1].parts.push(completed)
      continue
    }

    const isImage = text[frame.index] === '!' && text[frame.index + 1] === '['
    const bracketStart = isImage ? frame.index + 1 : frame.index
    const target = text[bracketStart] === '['
      ? findMappedLink(text, bracketStart, frame.end, referenceLabels, bracketEndings, parenthesisEndings)
      : null
    if (!target) {
      frame.parts.push(text[frame.index])
      frame.index += 1
      continue
    }
    frame.index = target.linkEnd + 1
    frames.push({ start: target.labelStart, end: target.labelEnd, index: target.labelStart, parts: [] })
  }
  return ''
}

function protectInlineCodeAndEscapes (line, vault) {
  let output = ''
  for (let index = 0; index < line.length;) {
    const ch = line[index]
    if (ch === '\\' && index + 1 < line.length && ASCII_PUNCTUATION.test(line[index + 1])) {
      output += vault.stash(line[index + 1])
      index += 2
      continue
    }
    if (ch === '`') {
      const codeEnd = findCodeSpanEnd(line, index)
      if (codeEnd > index) {
        let tickLen = 0
        while (index + tickLen < codeEnd && line[index + tickLen] === '`') tickLen += 1
        let inner = line.slice(index + tickLen, codeEnd - tickLen)
        if (inner.length >= 2 && inner.startsWith(' ') && inner.endsWith(' ') && /[^ ]/.test(inner)) {
          inner = inner.slice(1, -1)
        }
        output += vault.stash(inner)
        index = codeEnd
        continue
      }
    }
    output += ch
    index += 1
  }
  return output
}

function stripInlineMarkdownFromProtected (protectedLine, referenceLabels, footnoteLabels, lineEnding = '\n') {
  let current = protectedLine
  if (current.includes('<!--')) {
    current = current.replace(/<!--[\s\S]*?-->/g, '')
  }
  if (current.includes('[^')) {
    current = current.replace(/\[\^([^\]]+)\](?!:)/g, (full, label) => {
      const normalized = normalizeReferenceLabel(label)
      if (footnoteLabels.has(normalized) || /^[A-Za-z0-9_-]{1,32}$/.test(label.trim())) return ''
      return full
    })
  }
  current = stripMarkdownLinksAndImages(current, referenceLabels)
    .replace(/<([a-z][a-z0-9+.-]{1,31}:[^<>\s]+)>/gi, '$1')
    .replace(/<([^<>\s@]+@[^<>\s@]+\.[^<>\s@]+)>/g, '$1')
    .replace(HTML_BR_TAG_PATTERN, lineEnding)
    .replace(INLINE_HTML_TAG_PATTERN, '')
  current = stripInlineEmphasis(current)
  if (current.endsWith('\\') && !/[A-Za-z]:\\[^\r\n]*\\$/.test(current)) {
    current = current.slice(0, -1)
  }
  return current
}

function stripAtxHeadingClosingHashes (headingText) {
  if (/^#+[ \t]*$/.test(headingText)) return ''
  return headingText.replace(/[ \t]+#+[ \t]*$/, '')
}

function stripBlockquotePrefix (line, maxDepth = Infinity) {
  let cursor = 0
  let depth = 0
  while (depth < maxDepth && cursor < line.length) {
    let spaces = 0
    while (spaces < 3 && line[cursor + spaces] === ' ') spaces += 1
    if (line[cursor + spaces] !== '>') break
    cursor += spaces + 1
    if (line[cursor] === ' ' || line[cursor] === '\t') cursor += 1
    depth += 1
  }
  return { content: line.slice(cursor), depth }
}

function formatTableRowLine (protectedLine, referenceLabels, footnoteLabels, vault, lineEnding) {
  let trimmed = protectedLine.trim()
  if (trimmed.startsWith('|')) trimmed = trimmed.slice(1)
  if (trimmed.endsWith('|')) trimmed = trimmed.slice(0, -1)
  const cells = trimmed.split('|').map(cell => {
    const stripped = stripInlineMarkdownFromProtected(cell.trim(), referenceLabels, footnoteLabels, ' ')
    return vault.restore(stripped).trim()
  })
  return cells.join('\t')
}

function collectFootnoteLabels (text) {
  const labels = new Set()
  let fenceChar = ''
  let fenceLen = 0
  for (const match of text.matchAll(LINE_WITH_ENDING_PATTERN)) {
    const [, rawLine, ending] = match
    if (!rawLine && !ending) break
    const { content } = stripBlockquotePrefix(rawLine)
    const fence = content.match(/^ {0,3}(`{3,}|~{3,})/u)?.[1] || ''
    const closing = content.match(/^ {0,3}(`{3,}|~{3,})[ \t]*$/u)?.[1] || ''
    if (fenceChar) {
      if (closing && closing[0] === fenceChar && closing.length >= fenceLen) {
        fenceChar = ''
        fenceLen = 0
      }
      continue
    }
    if (fence) {
      fenceChar = fence[0]
      fenceLen = fence.length
      continue
    }
    const footnote = content.match(/^ {0,3}\[\^([^\]]+)\]:/)
    if (footnote) labels.add(normalizeReferenceLabel(footnote[1]))
  }
  return labels
}

function collectAllMarkdownReferenceLabels (text) {
  const referenceLabels = new Set()
  let fenceChar = ''
  let fenceLen = 0
  for (const match of text.matchAll(LINE_WITH_ENDING_PATTERN)) {
    const [, rawLine, ending] = match
    if (!rawLine && !ending) break
    const { content } = stripBlockquotePrefix(rawLine)
    const fence = content.match(/^ {0,3}(`{3,}|~{3,})/u)?.[1] || ''
    const closing = content.match(/^ {0,3}(`{3,}|~{3,})[ \t]*$/u)?.[1] || ''
    if (fenceChar) {
      if (closing && closing[0] === fenceChar && closing.length >= fenceLen) {
        fenceChar = ''
        fenceLen = 0
      }
      continue
    }
    if (fence) {
      fenceChar = fence[0]
      fenceLen = fence.length
      continue
    }
    if (/^ {0,3}\[\^[^\]]+\]:/.test(content)) continue
    const label = parseReferenceDefinition(content)
    if (label) referenceLabels.add(normalizeReferenceLabel(label))
  }
  return referenceLabels
}

function removeMarkdown (text) {
  const source = toText(text)
  if (!source) return ''

  const vault = createPlaceholderVault(source)
  const referenceLabels = collectAllMarkdownReferenceLabels(source)
  const footnoteLabels = collectFootnoteLabels(source)
  const rawLines = []
  for (const match of source.matchAll(LINE_WITH_ENDING_PATTERN)) {
    const [, line, ending] = match
    if (!line && !ending) break
    rawLines.push({ line, ending })
  }
  if (!rawLines.length) return source

  const defaultEnding = rawLines.find(item => item.ending)?.ending || '\n'
  const sourceEndsWithNewline = Boolean(rawLines[rawLines.length - 1]?.ending)
  const records = []
  let fence = null
  let inHtmlComment = false
  let inTable = false

  for (let index = 0; index < rawLines.length; index += 1) {
    const { line: rawLine, ending } = rawLines[index]

    if (fence) {
      const { content: unquoted, depth } = stripBlockquotePrefix(rawLine, fence.quoteDepth)
      if (depth < fence.quoteDepth) {
        fence = null
      } else {
        const closing = unquoted.match(/^ {0,3}(`{3,}|~{3,})[ \t]*$/u)?.[1] || ''
        if (closing && closing[0] === fence.char && closing.length >= fence.length) {
          fence = null
          records.push({ kind: 'removed', text: '', ending })
        } else {
          records.push({ kind: 'code', text: unquoted, ending })
        }
        continue
      }
    }

    let { content, depth: quoteDepth } = stripBlockquotePrefix(rawLine)

    if (inHtmlComment) {
      const closeIdx = content.indexOf('-->')
      if (closeIdx < 0) {
        records.push({ kind: 'removed', text: '', ending })
        continue
      }
      inHtmlComment = false
      content = content.slice(closeIdx + 3)
      if (isBlankLine(content)) {
        records.push({ kind: 'removed', text: '', ending })
        continue
      }
    }

    while (content.includes('<!--')) {
      const startIdx = content.indexOf('<!--')
      const closeIdx = content.indexOf('-->', startIdx + 4)
      if (closeIdx >= 0) {
        const before = content.slice(0, startIdx)
        const after = content.slice(closeIdx + 3)
        if (!before.trim() && !after.trim()) {
          content = ''
          records.push({ kind: 'removed', text: '', ending })
          break
        }
        content = before + after
      } else {
        const before = content.slice(0, startIdx)
        inHtmlComment = true
        if (!before.trim()) {
          content = ''
          records.push({ kind: 'removed', text: '', ending })
        } else {
          content = before
        }
        break
      }
    }
    if (records.length === index + 1) continue

    const backtickFence = content.match(/^ {0,3}(`{3,})([^`]*)$/u)
    const tildeFence = !backtickFence ? content.match(/^ {0,3}(~{3,})(.*)$/u) : null
    const fenceMatch = backtickFence || tildeFence
    if (fenceMatch) {
      inTable = false
      fence = { char: fenceMatch[1][0], length: fenceMatch[1].length, quoteDepth }
      records.push({ kind: 'removed', text: '', ending })
      continue
    }

    const footnoteDef = content.match(/^ {0,3}\[\^([^\]]+)\]:[ \t]*(.*)$/)
    if (footnoteDef) {
      inTable = false
      const body = footnoteDef[2]
      if (!body.trim()) {
        records.push({ kind: 'removed', text: '', ending })
      } else {
        records.push({ kind: 'paragraph', text: body, ending, quoteDepth })
      }
      continue
    }

    if (parseReferenceDefinition(content)) {
      inTable = false
      records.push({ kind: 'removed', text: '', ending })
      continue
    }

    if (isBlankLine(content)) {
      inTable = false
      records.push({ kind: 'blank', text: '', ending })
      continue
    }

    const previous = records[records.length - 1]
    if (
      SETEXT_UNDERLINE_LINE.test(content) &&
      previous &&
      previous.kind === 'paragraph' &&
      !previous.isTableRow &&
      previous.quoteDepth === quoteDepth
    ) {
      inTable = false
      previous.kind = 'heading'
      records.push({ kind: 'removed', text: '', ending })
      continue
    }

    if (TABLE_DELIMITER_LINE.test(content)) {
      if (previous && previous.kind === 'paragraph' && previous.rawProtected?.includes('|')) {
        previous.isTableRow = true
      }
      inTable = true
      records.push({ kind: 'removed', text: '', ending, isTableDelimiter: true })
      continue
    }

    if (THEMATIC_BREAK_LINE.test(content)) {
      inTable = false
      records.push({ kind: 'removed', text: '', ending })
      continue
    }

    const atxHeading = content.match(/^ {0,3}#{1,6}(?:[ \t]+|$)(.*)$/)
    if (atxHeading) {
      inTable = false
      const protectedHeading = protectInlineCodeAndEscapes(atxHeading[1], vault)
      const cleanedHeading = stripAtxHeadingClosingHashes(protectedHeading)
      records.push({ kind: 'heading', rawProtected: cleanedHeading, ending, quoteDepth })
      continue
    }

    const listMatch = content.match(/^([ \t]*)(?:[-+*]|\d{1,9}[.)])(?:[ \t]+(?:\[[ xX]\](?:[ \t]+|$))?([ \t]*.*)|[ \t]*)$/)
    if (listMatch) {
      inTable = false
      const indent = listMatch[1] || ''
      let rest = listMatch[2] ?? ''
      while (true) {
        const nestedQuote = stripBlockquotePrefix(rest)
        if (nestedQuote.depth > 0) {
          rest = nestedQuote.content
          continue
        }
        break
      }
      const protectedItem = protectInlineCodeAndEscapes(rest, vault)
      records.push({ kind: 'list', indent, rawProtected: protectedItem, ending, quoteDepth })
      continue
    }

    const protectedParagraph = protectInlineCodeAndEscapes(content, vault)
    const isTableRow = inTable && protectedParagraph.includes('|')
    if (!isTableRow) inTable = false
    records.push({
      kind: 'paragraph',
      rawProtected: protectedParagraph,
      isTableRow,
      ending,
      quoteDepth
    })
  }

  // Collapse redundant blank lines directly caused by removing block-level syntax lines
  const filtered = []
  let sawRemovedSinceLastKept = false
  for (const record of records) {
    if (record.kind === 'removed') {
      if (!record.isTableDelimiter) sawRemovedSinceLastKept = true
      continue
    }
    if (record.kind === 'blank' && sawRemovedSinceLastKept) {
      if (filtered.length === 0 || filtered[filtered.length - 1].kind === 'blank') {
        continue
      }
    }
    filtered.push({ ...record, precededByRemoved: sawRemovedSinceLastKept })
    sawRemovedSinceLastKept = false
  }
  while (sawRemovedSinceLastKept && filtered.length > 0 && filtered[filtered.length - 1].kind === 'blank') {
    filtered.pop()
  }

  const renderedLines = filtered.map((record, idx) => {
    const lineEnding = record.ending || (idx < filtered.length - 1 ? defaultEnding : '')
    let lineText = ''
    if (record.kind === 'code' || record.kind === 'blank') {
      lineText = record.text || ''
    } else if (record.isTableRow) {
      lineText = formatTableRowLine(record.rawProtected, referenceLabels, footnoteLabels, vault, lineEnding || defaultEnding)
    } else {
      const protectedInput = record.rawProtected ?? protectInlineCodeAndEscapes(record.text || '', vault)
      const stripped = stripInlineMarkdownFromProtected(protectedInput, referenceLabels, footnoteLabels, lineEnding || defaultEnding)
      lineText = (record.indent || '') + vault.restore(stripped)
    }
    const isLast = idx === filtered.length - 1
    const finalEnding = isLast ? (sourceEndsWithNewline ? (record.ending || defaultEnding) : '') : (record.ending || defaultEnding)
    return lineText + finalEnding
  })

  return renderedLines.join('')
}

function findClosingDelimiter (text, start, opening, closing) {
  let depth = 0
  for (let index = start; index < text.length; index += 1) {
    if (text[index] === '\\') {
      index += 1
      continue
    }
    if (text[index] === opening) depth += 1
    if (text[index] !== closing) continue
    depth -= 1
    if (depth === 0) return index
  }
  return -1
}

function isEscapedCharacter (text, index) {
  let slashCount = 0
  for (let cursor = index - 1; cursor >= 0 && text[cursor] === '\\'; cursor -= 1) slashCount += 1
  return slashCount % 2 === 1
}

function normalizeReferenceLabel (label) {
  return label
    .replace(/\\([[\]\\])/g, '$1')
    .trim()
    .replace(/\p{White_Space}+/gu, ' ')
    .toLowerCase()
}

function buildDelimiterMap (text, opening, closing) {
  const stack = []
  const endings = new Map()
  for (let index = 0; index < text.length; index += 1) {
    if (text[index] === '\\') {
      index += 1
      continue
    }
    if (text[index] === opening) stack.push(index)
    else if (text[index] === closing && stack.length) endings.set(stack.pop(), index)
  }
  return endings
}

function buildReferenceDefinitionRanges (text) {
  const ranges = new Map()
  for (const match of text.matchAll(LINE_WITH_ENDING_PATTERN)) {
    const [, line, ending] = match
    if (!line && !ending) break
    if (parseReferenceDefinition(line)) ranges.set(match.index, match.index + line.length)
  }
  return ranges
}

function findMappedImageEnd (text, start, rangeEnd, referenceLabels, bracketEndings, parenthesisEndings) {
  if (text[start] !== '!' || text[start + 1] !== '[' || isEscapedCharacter(text, start)) return -1
  const labelEnd = bracketEndings.get(start + 1)
  if (!Number.isInteger(labelEnd) || labelEnd >= rangeEnd) return -1
  const destinationStart = labelEnd + 1
  if (text[destinationStart] === '(') {
    const destinationEnd = parenthesisEndings.get(destinationStart)
    return Number.isInteger(destinationEnd) && destinationEnd < rangeEnd ? destinationEnd : -1
  }
  if (text[destinationStart] === '[') {
    const destinationEnd = bracketEndings.get(destinationStart)
    return Number.isInteger(destinationEnd) && destinationEnd < rangeEnd ? destinationEnd : -1
  }
  const label = text.slice(start + 2, labelEnd)
  return referenceLabels.has(normalizeReferenceLabel(label)) ? labelEnd : -1
}

function findMappedLink (text, start, rangeEnd, referenceLabels, bracketEndings, parenthesisEndings) {
  if (text[start] !== '[') return null
  const labelEnd = bracketEndings.get(start)
  if (!Number.isInteger(labelEnd) || labelEnd >= rangeEnd) return null
  const labelStart = start + 1
  const label = text.slice(labelStart, labelEnd)
  const destinationStart = labelEnd + 1

  if (text[destinationStart] === '(') {
    const linkEnd = parenthesisEndings.get(destinationStart)
    return Number.isInteger(linkEnd) && linkEnd < rangeEnd ? { labelStart, labelEnd, linkEnd } : null
  }
  if (text[destinationStart] === '[') {
    const linkEnd = bracketEndings.get(destinationStart)
    if (!Number.isInteger(linkEnd) || linkEnd >= rangeEnd) return null
    const explicitReference = text.slice(destinationStart + 1, linkEnd)
    const reference = explicitReference || label
    return referenceLabels.has(normalizeReferenceLabel(reference)) ? { labelStart, labelEnd, linkEnd } : null
  }
  return referenceLabels.has(normalizeReferenceLabel(label)) ? { labelStart, labelEnd, linkEnd: labelEnd } : null
}

function stripMarkdownLinks (text, referenceLabels = new Set()) {
  const bracketEndings = buildDelimiterMap(text, '[', ']')
  const parenthesisEndings = buildDelimiterMap(text, '(', ')')
  const referenceDefinitionRanges = buildReferenceDefinitionRanges(text)
  const frames = [{ start: 0, end: text.length, index: 0, parts: [] }]
  while (frames.length) {
    const frame = frames[frames.length - 1]
    if (frame.index >= frame.end) {
      const completed = frame.parts.join('')
      frames.pop()
      if (!frames.length) return completed
      frames[frames.length - 1].parts.push(completed)
      continue
    }

    const referenceDefinitionEnd = frames.length === 1 ? referenceDefinitionRanges.get(frame.index) : undefined
    if (Number.isInteger(referenceDefinitionEnd)) {
      frame.parts.push(text.slice(frame.index, referenceDefinitionEnd))
      frame.index = referenceDefinitionEnd
      continue
    }

    const imageEnd = findMappedImageEnd(text, frame.index, frame.end, referenceLabels, bracketEndings, parenthesisEndings)
    if (imageEnd >= 0) {
      frame.parts.push(text.slice(frame.index, imageEnd + 1))
      frame.index = imageEnd + 1
      continue
    }

    const link = findMappedLink(text, frame.index, frame.end, referenceLabels, bracketEndings, parenthesisEndings)
    if (!link) {
      frame.parts.push(text[frame.index])
      frame.index += 1
      continue
    }
    frame.index = link.linkEnd + 1
    frames.push({ start: link.labelStart, end: link.labelEnd, index: link.labelStart, parts: [] })
  }
  return ''
}

function parseReferenceDefinition (line) {
  const indentation = line.match(/^ {0,3}/)?.[0].length || 0
  if (line[indentation] !== '[') return ''
  const labelEnd = findClosingDelimiter(line, indentation, '[', ']')
  if (labelEnd < 0 || line[labelEnd + 1] !== ':') return ''
  const destination = line.slice(labelEnd + 2).trimStart()
  if (!destination || (destination[0] === '<' ? destination.indexOf('>') <= 1 : !/^\S+/u.test(destination))) return ''
  return line.slice(indentation + 1, labelEnd)
}

function collectReferenceLabels (text) {
  const referenceLabels = new Set()
  let fenceCharacter = ''
  let fenceLength = 0
  const lines = text.matchAll(LINE_WITH_ENDING_PATTERN)
  for (const match of lines) {
    const [, line, ending] = match
    if (!line && !ending) break
    const fence = line.match(/^ {0,3}(`{3,}|~{3,})/u)?.[1] || ''
    const closingFence = line.match(/^ {0,3}(`{3,}|~{3,})[ \t]*$/u)?.[1] || ''
    if (fenceCharacter) {
      if (closingFence && closingFence[0] === fenceCharacter && closingFence.length >= fenceLength) {
        fenceCharacter = ''
        fenceLength = 0
      }
      continue
    }
    if (/^(?: {4}|\t)/u.test(line)) continue
    if (fence) {
      fenceCharacter = fence[0]
      fenceLength = fence.length
      continue
    }
    const label = parseReferenceDefinition(line)
    if (label) referenceLabels.add(normalizeReferenceLabel(label))
  }
  return referenceLabels
}

function collectImageReferenceLabels (text, referenceLabels) {
  const imageLabels = new Set()
  for (let index = 0; index < text.length;) {
    if (text[index] !== '!' || text[index + 1] !== '[' || isEscapedCharacter(text, index)) {
      index += 1
      continue
    }
    const labelEnd = findClosingDelimiter(text, index + 1, '[', ']')
    if (labelEnd < 0) {
      index += 1
      continue
    }
    const label = text.slice(index + 2, labelEnd)
    const destinationStart = labelEnd + 1
    if (text[destinationStart] === '(') {
      const imageEnd = findClosingDelimiter(text, destinationStart, '(', ')')
      index = imageEnd < 0 ? labelEnd + 1 : imageEnd + 1
      continue
    }
    if (text[destinationStart] === '[') {
      const imageEnd = findClosingDelimiter(text, destinationStart, '[', ']')
      if (imageEnd >= 0) {
        const explicitReference = text.slice(destinationStart + 1, imageEnd)
        const normalized = normalizeReferenceLabel(explicitReference || label)
        if (referenceLabels.has(normalized)) imageLabels.add(normalized)
        index = imageEnd + 1
        continue
      }
    }
    const normalized = normalizeReferenceLabel(label)
    if (referenceLabels.has(normalized)) imageLabels.add(normalized)
    index = labelEnd + 1
  }
  return imageLabels
}

function removeReferenceDefinitions (text, preservedLabels = new Set()) {
  const referenceLabels = new Set()
  const lines = text.matchAll(LINE_WITH_ENDING_PATTERN)
  let result = ''
  for (const match of lines) {
    const [, line, ending] = match
    if (!line && !ending) break
    const label = parseReferenceDefinition(line)
    if (label) {
      const normalized = normalizeReferenceLabel(label)
      referenceLabels.add(normalized)
      if (preservedLabels.has(normalized)) result += line + ending
    } else result += line + ending
  }
  return { text: result, referenceLabels }
}

function removeLinks (text) {
  const withoutAnchors = toText(text).replace(/<a\b(?:[^>"']|"[^"]*"|'[^']*')*>([\s\S]*?)<\/a>/gi, '$1')
  const allReferenceLabels = collectReferenceLabels(withoutAnchors)
  const imageReferenceLabels = collectImageReferenceLabels(withoutAnchors, allReferenceLabels)
  const withoutDefinitions = removeReferenceDefinitions(withoutAnchors, imageReferenceLabels)
  return stripMarkdownLinks(withoutDefinitions.text, withoutDefinitions.referenceLabels)
    .replace(/<([a-z][a-z0-9+.-]{1,31}:[^<>\s]+)>/gi, '$1')
    .replace(/<([^<>\s@]+@[^<>\s@]+\.[^<>\s@]+)>/g, '$1')
}

function addCjkLatinSpacing (text) {
  const characters = [...toText(text)]
  const clusters = []
  for (let index = 0; index < characters.length;) {
    const start = index
    index += 1
    while (index < characters.length && isMarkCharacter(characters[index])) index += 1
    const value = characters.slice(start, index).join('')
    const base = characters[start]
    clusters.push({ value, cjk: isCjkCharacter(base), latin: isLatinOrNumberCharacter(base) })
  }

  let result = ''
  let previous = null
  for (const cluster of clusters) {
    if (previous && ((previous.cjk && cluster.latin) || (previous.latin && cluster.cjk))) result += ' '
    result += cluster.value
    previous = cluster
  }
  return result
}

function replaceStraightQuotes (text) {
  let doubleQuoteOpen = true
  let singleQuoteOpen = true
  const characters = [...text]
  return characters.map((character, index) => {
    if (character === '"') {
      const previous = adjacentBaseCharacter(characters, index, -1)
      const next = adjacentBaseCharacter(characters, index, 1)
      if (/\p{Number}/u.test(previous) && (!next || /[\p{White_Space}\p{Punctuation}]/u.test(next))) return character
      const isOpening = !previous || /[\p{White_Space}\p{Punctuation}]/u.test(previous)
      const isClosing = !next || /[\p{White_Space}\p{Punctuation})\]}>]/u.test(next)
      const useOpening = isOpening && !isClosing ? true : isClosing && !isOpening ? false : doubleQuoteOpen
      const replacement = useOpening ? '“' : '”'
      doubleQuoteOpen = !useOpening
      return replacement
    }
    if (character !== "'") return character
    const previous = adjacentBaseCharacter(characters, index, -1)
    const next = adjacentBaseCharacter(characters, index, 1)
    const joinsLetters = /\p{Letter}/u.test(previous) && /\p{Letter}/u.test(next) &&
      !isCjkCharacter(previous) && !isCjkCharacter(next)
    const joinsNumbers = /\p{Number}/u.test(previous) && /\p{Number}/u.test(next)
    if ((isLatinCharacter(previous) && isLatinCharacter(next)) || joinsLetters || joinsNumbers) return character
    const isOpening = !previous || /[\p{White_Space}\p{Punctuation}]/u.test(previous)
    const isClosing = !next || /[\p{White_Space}\p{Punctuation})\]}>]/u.test(next)
    const useOpening = isOpening && !isClosing ? true : isClosing && !isOpening ? false : singleQuoteOpen
    const replacement = useOpening ? '‘' : '’'
    singleQuoteOpen = !useOpening
    return replacement
  }).join('')
}

function findCodeSpanEnd (text, start) {
  if (text[start] !== '`' || (start > 0 && text[start - 1] === '`')) return -1
  let markerEnd = start
  while (text[markerEnd] === '`') markerEnd += 1
  const markerLength = markerEnd - start
  let searchIndex = markerEnd
  while (searchIndex < text.length) {
    const nextTick = text.indexOf('`', searchIndex)
    if (nextTick < 0) return -1
    let tickEnd = nextTick
    while (text[tickEnd] === '`') tickEnd += 1
    if (tickEnd - nextTick === markerLength) return tickEnd
    searchIndex = tickEnd
  }
  return -1
}

function findFencedCodeBlockEnd (text, start) {
  if (start > 0 && text[start - 1] !== '\n' && text[start - 1] !== '\r') return -1
  const openingEnd = text.indexOf('\n', start)
  const openingLine = text.slice(start, openingEnd < 0 ? text.length : openingEnd).replace(/\r$/u, '')
  const marker = openingLine.match(/^ {0,3}(`{3,}|~{3,})/u)?.[1] || ''
  if (!marker) return -1

  let lineStart = openingEnd < 0 ? text.length : openingEnd + 1
  while (lineStart < text.length) {
    const lineEnd = text.indexOf('\n', lineStart)
    const line = text.slice(lineStart, lineEnd < 0 ? text.length : lineEnd).replace(/\r$/u, '')
    const closing = line.match(/^ {0,3}(`{3,}|~{3,})[ \t]*$/u)?.[1] || ''
    if (closing && closing[0] === marker[0] && closing.length >= marker.length) return lineEnd < 0 ? text.length : lineEnd + 1
    if (lineEnd < 0) break
    lineStart = lineEnd + 1
  }
  return text.length
}

function findIndentedCodeBlockEnd (text, start) {
  if (start > 0 && text[start - 1] !== '\n' && text[start - 1] !== '\r') return -1
  let lineStart = start
  let end = start
  let sawCodeLine = false
  while (lineStart < text.length) {
    const lineEnd = text.indexOf('\n', lineStart)
    const line = text.slice(lineStart, lineEnd < 0 ? text.length : lineEnd).replace(/\r$/u, '')
    if (/^(?: {4}|\t)/u.test(line)) {
      sawCodeLine = true
      end = lineEnd < 0 ? text.length : lineEnd + 1
      if (lineEnd < 0) break
      lineStart = lineEnd + 1
      continue
    }
    if (sawCodeLine && line.trim() === '') {
      end = lineEnd < 0 ? text.length : lineEnd + 1
      if (lineEnd < 0) break
      lineStart = lineEnd + 1
      continue
    }
    break
  }
  return sawCodeLine ? end : -1
}

function findHtmlLikeEnd (text, start) {
  if (text[start] !== '<' || !/[A-Za-z!/?]/.test(text[start + 1] || '')) return -1
  let quote = ''
  for (let index = start + 1; index < text.length; index += 1) {
    const character = text[index]
    if (quote) {
      if (character === quote) quote = ''
      continue
    }
    if (character === '"' || character === "'") quote = character
    else if (character === '>') return index + 1
    else if (character === '\n' || character === '\r') return -1
  }
  return -1
}

function findProtectedMarkdownEnd (text, start, options = {}) {
  const labelStart = text[start] === '!' ? start + 1 : start
  if (text[labelStart] !== '[' || isEscapedCharacter(text, labelStart)) return -1
  const labelEnd = findClosingDelimiter(text, labelStart, '[', ']')
  if (labelEnd < 0) return -1
  const label = text.slice(labelStart + 1, labelEnd)
  const destinationStart = labelEnd + 1
  if (text[destinationStart] === '(') {
    const destinationEnd = findClosingDelimiter(text, destinationStart, '(', ')')
    return destinationEnd < 0 ? -1 : destinationEnd + 1
  }
  if (text[destinationStart] === '[') {
    const destinationEnd = findClosingDelimiter(text, destinationStart, '[', ']')
    if (destinationEnd < 0) return -1
    if (text[start] === '!') return destinationEnd + 1
    if (options.referenceLabels) {
      const explicitReference = text.slice(destinationStart + 1, destinationEnd)
      const reference = normalizeReferenceLabel(explicitReference || label)
      return options.referenceLabels.has(reference) ? destinationEnd + 1 : -1
    }
    return destinationEnd + 1
  }
  if (options.referenceLabels?.has(normalizeReferenceLabel(label))) return labelEnd + 1
  if (options.protectImageLabels && text[start] === '!') return labelEnd + 1
  return -1
}

const URL_LIKE_PATTERN = /(?:(?:[a-z][a-z0-9+.-]*:\/\/|mailto:)[A-Za-z0-9\-._~:/?#[\]@!$&'()*+,;=%]+|[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,})/iuy
const URL_BOUNDARY_PATTERN = /[\s<>"']/g

function trimTrailingUrlPunctuation (url) {
  let end = url.length
  while (end > 0) {
    const ch = url[end - 1]
    if (ch === '.' || ch === ',' || ch === '!' || ch === '?' || ch === ';' || ch === ':') {
      end -= 1
      continue
    }
    if (ch === ')') {
      let opens = 0
      let closes = 0
      for (let i = 0; i < end; i += 1) {
        if (url[i] === '(') opens += 1
        else if (url[i] === ')') closes += 1
      }
      if (closes > opens) {
        end -= 1
        continue
      }
    }
    if (ch === ']') {
      let opens = 0
      let closes = 0
      for (let i = 0; i < end; i += 1) {
        if (url[i] === '[') opens += 1
        else if (url[i] === ']') closes += 1
      }
      if (closes > opens) {
        end -= 1
        continue
      }
    }
    if (ch === '}') {
      end -= 1
      continue
    }
    break
  }
  return end
}

function isAsciiUrlTokenChar (character) {
  if (!character) return false
  const code = character.charCodeAt(0)
  return (code >= 48 && code <= 57) ||
    (code >= 65 && code <= 90) ||
    (code >= 97 && code <= 122) ||
    code === 46 || code === 95 || code === 37 || code === 43 || code === 45
}

function isAsciiAlphaNumeric (character) {
  if (!character) return false
  const code = character.charCodeAt(0)
  return (code >= 48 && code <= 57) || (code >= 65 && code <= 90) || (code >= 97 && code <= 122)
}

function findUrlLikeEnd (text, start, scanState = null) {
  if (!isAsciiAlphaNumeric(text[start])) return -1
  if (start > 0 && isAsciiUrlTokenChar(text[start - 1])) return -1
  if (scanState && start < scanState.noUrlUntil) return -1
  if (scanState) {
    if (scanState.nextSpecial < start) {
      const nextColon = text.indexOf(':', start)
      const nextAt = text.indexOf('@', start)
      scanState.nextSpecial = nextColon < 0 ? nextAt : nextAt < 0 ? nextColon : Math.min(nextColon, nextAt)
    }
    if (scanState.nextSpecial < 0) {
      scanState.noUrlUntil = text.length
      return -1
    }
    if (scanState.nextBoundary < start) {
      URL_BOUNDARY_PATTERN.lastIndex = start
      const boundaryMatch = URL_BOUNDARY_PATTERN.exec(text)
      scanState.nextBoundary = boundaryMatch ? boundaryMatch.index : text.length
    }
    if (scanState.nextBoundary < scanState.nextSpecial) {
      scanState.noUrlUntil = scanState.nextBoundary + 1
      return -1
    }
  }
  URL_LIKE_PATTERN.lastIndex = start
  const match = URL_LIKE_PATTERN.exec(text)
  if (!match) return -1
  const trimmedLength = trimTrailingUrlPunctuation(match[0])
  return trimmedLength > 0 ? start + trimmedLength : -1
}

function transformOutsideProtectedSegments (text, transform, options = {}) {
  let result = ''
  let plainStart = 0
  let index = 0
  const urlScanState = { noUrlUntil: 0, nextSpecial: -1, nextBoundary: -1 }
  while (index < text.length) {
    const protectedEnd = Math.max(
      options.protectFencedCode ? findFencedCodeBlockEnd(text, index) : -1,
      options.protectIndentedCode ? findIndentedCodeBlockEnd(text, index) : -1,
      findCodeSpanEnd(text, index),
      findHtmlLikeEnd(text, index),
      findProtectedMarkdownEnd(text, index, options),
      findUrlLikeEnd(text, index, urlScanState)
    )
    if (protectedEnd <= index) {
      index += 1
      continue
    }
    result += transform(text.slice(plainStart, index)) + text.slice(index, protectedEnd)
    index = protectedEnd
    plainStart = protectedEnd
  }
  return result + transform(text.slice(plainStart))
}

function replaceAsciiStops (text) {
  const characters = [...text]
  return characters.map((character, index) => {
    if (character !== '.') return character
    const previous = adjacentBaseCharacter(characters, index, -1)
    const next = adjacentBaseCharacter(characters, index, 1)
    const belongsToToken = isLatinOrNumberCharacter(next) &&
      (isLatinOrNumberCharacter(previous) || !isWordCharacter(previous))
    return belongsToToken ? character : '。'
  }).join('')
}

function punctuationToCjk (text, options = {}) {
  if (options.editorMode === 'code') return toText(text)
  const replacements = new Map([
    [',', '，'], [';', '；'], [':', '：'], ['?', '？'], ['!', '！'],
    ['(', '（'], [')', '）'], ['[', '【'], [']', '】'], ['{', '｛'], ['}', '｝'],
    ['<', '《'], ['>', '》'], ['~', '～']
  ])
  return transformOutsideProtectedSegments(toText(text), segment => {
    const withEllipses = segment.replace(/\.{3}/g, '……').replace(/--/g, '——')
    const withStops = replaceAsciiStops(withEllipses)
    const withMappedPunctuation = [...withStops].map(character => replacements.get(character) || character).join('')
    return replaceStraightQuotes(withMappedPunctuation)
  })
}

function punctuationToLatin (text, options = {}) {
  if (options.editorMode === 'code') return toText(text)
  const replacements = new Map([
    ['，', ','], ['、', ','], ['。', '.'], ['．', '.'], ['；', ';'], ['：', ':'], ['？', '?'], ['！', '!'],
    ['（', '('], ['）', ')'], ['【', '['], ['】', ']'], ['〔', '['], ['〕', ']'], ['｛', '{'], ['｝', '}'],
    ['《', '<'], ['》', '>'], ['〈', '<'], ['〉', '>'], ['～', '~'], ['〜', '~'],
    ['“', '"'], ['”', '"'], ['‘', "'"], ['’', "'"], ['「', '"'], ['」', '"'], ['『', '"'], ['』', '"'],
    ['﹁', '"'], ['﹂', '"'], ['﹃', '"'], ['﹄', '"'], ['〝', '"'], ['〞', '"'], ['—', '--'], ['＂', '"'], ['＇', "'"],
    ['｡', '.'], ['､', ','],
    ['＃', '#'], ['％', '%'], ['＆', '&'], ['＋', '+'], ['－', '-'], ['＜', '<'], ['＝', '='], ['＞', '>'],
    ['＠', '@'], ['［', '['], ['＼', '\\'], ['］', ']'], ['＾', '^'], ['＿', '_'], ['｀', '`'], ['｜', '|']
  ])
  return transformOutsideProtectedSegments(toText(text), segment => {
    const normalized = segment.replace(/……/g, '...').replace(/…/g, '...').replace(/——/g, '--')
    return [...normalized].map(character => {
      const replacement = replacements.get(character)
      if (replacement) return replacement
      const codePoint = character.codePointAt(0)
      if (codePoint < 0xFF01 || codePoint > 0xFF5E || /[\p{Letter}\p{Number}]/u.test(character)) return character
      return String.fromCodePoint(codePoint - 0xFEE0)
    }).join('')
  })
}

const formatters = Object.freeze({
  reflowLines,
  escapedBreaks: convertEscapedBreaks,
  removeWhitespace,
  ghostCharactersToSpaces,
  removeHalfwidthSpaces,
  removeBlankLines,
  removeMarkdown,
  removeLinks,
  spaceCjkLatin: addCjkLatinSpacing,
  punctuationToCjk,
  punctuationToLatin
})

export function formatText (text, action, options = {}) {
  const formatter = formatters[action]
  if (!formatter) return toText(text)
  return formatter(text, options)
}

export function mapFormattedOffset (text, action, offset, options = {}) {
  const source = toText(text)
  const boundedOffset = Math.max(0, Math.min(source.length, Number(offset) || 0))
  if (boundedOffset === 0) return 0
  if (boundedOffset === source.length) return formatText(source, action, options).length
  return formatText(source.slice(0, boundedOffset), action, options).length
}
