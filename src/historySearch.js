function normalizeSearchValue (value) {
  return String(value || '').toLocaleLowerCase()
}

export function markdownToPlainText (value) {
  return String(value || '')
    .replace(/```[\s\S]*?```/g, block => block.replace(/^```[^\n]*\n?|```$/g, ''))
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^\s{0,3}(?:#{1,6}\s+|>\s*|(?:[-+*]|\d+[.)])\s+(?:\[[ xX]\]\s+)?)/gm, '')
    .replace(/[*_~`]/g, '')
}

export function filterHistoryEntries (history, query) {
  const normalizedQuery = normalizeSearchValue(query).trim()
  if (!normalizedQuery) return history

  return history.filter(item => matchesHistoryEntry(item, normalizedQuery, true))
}

function clampSurrogateIndex (text, index, direction = 1) {
  if (index <= 0 || index >= text.length) return Math.max(0, Math.min(text.length, index))
  const code = text.charCodeAt(index)
  if (code >= 0xdc00 && code <= 0xdfff) {
    return direction < 0 ? index - 1 : Math.min(text.length, index + 1)
  }
  return index
}

export function matchesHistoryEntry (item, query, queryIsNormalized = false) {
  const normalizedQuery = queryIsNormalized ? String(query || '').trim() : normalizeSearchValue(query).trim()
  if (!normalizedQuery) return true
  const hasContent = typeof item?.content === 'string'
  return (
    normalizeSearchValue(item?.title).includes(normalizedQuery) ||
    (!hasContent && normalizeSearchValue(item?.autoTitle).includes(normalizedQuery)) ||
    (hasContent && normalizeSearchValue(item.content).includes(normalizedQuery)) ||
    (hasContent && item.editorMode === 'markdown' && normalizeSearchValue(markdownToPlainText(item.content)).includes(normalizedQuery))
  )
}

export function getHistorySearchSnippet (item, query, maxLength = 44) {
  const rawContent = typeof item?.content === 'string' ? item.content : item?.autoTitle
  const source = item?.editorMode === 'markdown' ? markdownToPlainText(rawContent) : rawContent
  const content = String(source || '').replace(/\s+/g, ' ').trim()
  if (!content || content.length <= maxLength) return content

  const normalizedQuery = normalizeSearchValue(query).trim()
  const matchIndex = normalizedQuery
    ? normalizeSearchValue(content).indexOf(normalizedQuery)
    : -1
  const preferredStart = matchIndex >= 0
    ? matchIndex - Math.floor((maxLength - normalizedQuery.length) / 2)
    : 0
  const start = clampSurrogateIndex(content, Math.max(0, Math.min(preferredStart, content.length - maxLength)), -1)
  const end = clampSurrogateIndex(content, Math.min(content.length, start + maxLength), 1)
  return `${start > 0 ? '...' : ''}${content.slice(start, end)}${end < content.length ? '...' : ''}`
}
