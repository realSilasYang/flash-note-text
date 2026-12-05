const DEFAULT_SCROLLBAR_SIZE = 12

function allowsScrollbar (element, axis) {
  const view = element?.ownerDocument?.defaultView
  const overflow = view?.getComputedStyle?.(element)?.[axis === 'vertical' ? 'overflowY' : 'overflowX']
  return !overflow || overflow === 'auto' || overflow === 'scroll' || overflow === 'overlay'
}

export function isPointerWithinScrollbar (element, clientX, clientY, fallbackSize = DEFAULT_SCROLLBAR_SIZE) {
  if (!element?.getBoundingClientRect) return false
  const overflowsVertically = element.scrollHeight > element.clientHeight + 1
  const overflowsHorizontally = element.scrollWidth > element.clientWidth + 1
  if (!overflowsVertically && !overflowsHorizontally) return false

  const rect = element.getBoundingClientRect()
  const insideX = clientX >= rect.left - 1 && clientX <= rect.right + 1
  const insideY = clientY >= rect.top - 1 && clientY <= rect.bottom + 1
  if (!insideX || !insideY) return false

  const verticalGutterWidth = element.offsetWidth - element.clientWidth
  const horizontalGutterHeight = element.offsetHeight - element.clientHeight
  const verticalSize = Math.max(verticalGutterWidth, fallbackSize)
  const horizontalSize = Math.max(horizontalGutterHeight, fallbackSize)
  const nearRightEdge = overflowsVertically && (
    (verticalGutterWidth > 0 && clientX >= rect.left + element.clientWidth - 1) ||
    clientX >= rect.right - verticalSize - 1
  )
  const nearBottomEdge = overflowsHorizontally && (
    (horizontalGutterHeight > 0 && clientY >= rect.top + element.clientHeight - 1) ||
    clientY >= rect.bottom - horizontalSize - 1
  )
  if (!nearRightEdge && !nearBottomEdge) return false

  return (nearRightEdge && allowsScrollbar(element, 'vertical')) ||
    (nearBottomEdge && allowsScrollbar(element, 'horizontal'))
}

export function findScrollbarUnderPointer (root, target, clientX, clientY) {
  let element = target
  while (element && root?.contains?.(element)) {
    if (isPointerWithinScrollbar(element, clientX, clientY)) return element
    if (element === root) break
    element = element.parentElement
  }
  return null
}
