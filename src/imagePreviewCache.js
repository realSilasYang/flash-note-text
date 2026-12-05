const xiaohongshuPreviewCache = new Map()
const MAX_PREVIEW_CACHE_ENTRIES = 4
const MAX_LONG_TEMPLATE_VARIANTS = 8

function normalizeColor (color) {
  return String(color || '').trim().toUpperCase()
}

export function getXiaohongshuLongVariantKey (templateName, color) {
  return JSON.stringify([String(templateName || ''), normalizeColor(color)])
}

function getCacheKey (initialData) {
  const entryId = String(initialData?.entryId || 'current-entry')
  const kind = initialData?.kind === 'xiaohongshu-long' ? 'long' : 'cards'
  return `${entryId}:${kind}`
}

function matchesSource (cached, initialData) {
  if (!cached) return false
  return cached.title === String(initialData?.title || '') &&
    cached.content === String(initialData?.content || '') &&
    cached.editorMode === String(initialData?.editorMode || 'text')
}

function touchCacheEntry (key, cached) {
  xiaohongshuPreviewCache.delete(key)
  xiaohongshuPreviewCache.set(key, cached)
  while (xiaohongshuPreviewCache.size > MAX_PREVIEW_CACHE_ENTRIES) {
    const oldestKey = xiaohongshuPreviewCache.keys().next().value
    if (oldestKey === undefined) break
    xiaohongshuPreviewCache.delete(oldestKey)
  }
}

function ensureCache (initialData) {
  const key = getCacheKey(initialData)
  let cached = xiaohongshuPreviewCache.get(key)
  if (!matchesSource(cached, initialData)) {
    cached = {
      title: String(initialData?.title || ''),
      content: String(initialData?.content || ''),
      editorMode: String(initialData?.editorMode || 'text'),
      cards: [],
      cardColorOffsets: new Map(),
      longTemplates: [],
      longTemplateCards: new Map(),
      selectedCardId: '',
      selectedLongTemplateName: '',
      selectedLongTemplateColor: ''
    }
  }
  touchCacheEntry(key, cached)
  return cached
}

export function getXiaohongshuPreviewCache (initialData) {
  const key = getCacheKey(initialData)
  const cached = xiaohongshuPreviewCache.get(key)
  if (!matchesSource(cached, initialData)) return null
  touchCacheEntry(key, cached)
  return cached
}

export function cacheXiaohongshuCards (initialData, cards) {
  const cached = ensureCache(initialData)
  cached.cards = Array.isArray(cards) ? cards : []
  return cached
}

export function cacheXiaohongshuCardColorOffset (initialData, cardName, offset) {
  const cached = ensureCache(initialData)
  const name = String(cardName || '')
  const normalizedOffset = Math.max(0, Number(offset) || 0)
  if (name) cached.cardColorOffsets.set(name, normalizedOffset)
  return cached
}

export function clearXiaohongshuCardColorOffsets (initialData) {
  const cached = ensureCache(initialData)
  cached.cardColorOffsets.clear()
  return cached
}

export function cacheXiaohongshuLongTemplates (initialData, templates) {
  const cached = ensureCache(initialData)
  cached.longTemplates = Array.isArray(templates) ? templates : []
  return cached
}

export function cacheXiaohongshuLongTemplateCards (initialData, templateName, color, cards) {
  const cached = ensureCache(initialData)
  const name = String(templateName || '')
  if (name && Array.isArray(cards) && cards.length > 0) {
    const variantKey = getXiaohongshuLongVariantKey(name, color)
    cached.longTemplateCards.delete(variantKey)
    cached.longTemplateCards.set(variantKey, cards)
    while (cached.longTemplateCards.size > MAX_LONG_TEMPLATE_VARIANTS) {
      const oldestKey = cached.longTemplateCards.keys().next().value
      if (oldestKey === undefined) break
      cached.longTemplateCards.delete(oldestKey)
    }
    cached.selectedLongTemplateName = name
    cached.selectedLongTemplateColor = normalizeColor(color)
  }
  return cached
}

export function cacheXiaohongshuSelection (initialData, { cardId, templateColor, templateName } = {}) {
  const cached = ensureCache(initialData)
  if (typeof cardId === 'string') cached.selectedCardId = cardId
  if (typeof templateName === 'string' && templateName) cached.selectedLongTemplateName = templateName
  if (typeof templateColor === 'string') cached.selectedLongTemplateColor = normalizeColor(templateColor)
  return cached
}
