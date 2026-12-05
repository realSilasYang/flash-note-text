export function escapeRegExp (value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function findLiteralMatches (text, searchText) {
  if (!text || !searchText) return []

  const regex = new RegExp(escapeRegExp(searchText), 'giu')
  return Array.from(text.matchAll(regex), match => ({
    start: match.index,
    end: match.index + match[0].length
  }))
}

export function replaceLiteralMatches (text, searchText, replacement) {
  if (!text || !searchText) return { text, count: 0 }

  let count = 0
  const regex = new RegExp(escapeRegExp(searchText), 'giu')
  const nextText = text.replace(regex, () => {
    count += 1
    return replacement
  })
  return count === 0 ? { text, count: 0 } : { text: nextText, count }
}
