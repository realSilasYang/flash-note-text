import { useEffect, useState } from 'react'
import { AUTO_CODE_LANGUAGE, PLAIN_CODE_LANGUAGE } from './editorMode'

const EMPTY_DETECTION = Object.freeze({ language: null, confidence: 0, source: 'empty', candidates: [] })
const MANUAL_PLAIN_DETECTION = Object.freeze({ ...EMPTY_DETECTION, source: 'manual-plain' })
const ERROR_DETECTION = Object.freeze({ ...EMPTY_DETECTION, source: 'error' })

function isSameDetection (left, right) {
  if (left === right) return true
  if (!left || !right) return false
  if (left.language !== right.language || left.confidence !== right.confidence || left.source !== right.source) return false
  const leftCandidates = left.candidates || []
  const rightCandidates = right.candidates || []
  if (leftCandidates.length !== rightCandidates.length) return false
  for (let index = 0; index < leftCandidates.length; index += 1) {
    if (
      leftCandidates[index]?.language !== rightCandidates[index]?.language ||
      leftCandidates[index]?.confidence !== rightCandidates[index]?.confidence
    ) {
      return false
    }
  }
  return true
}

export function useCodeLanguageDetection ({ enabled, filename, preference, text }) {
  const [detection, setDetection] = useState(EMPTY_DETECTION)

  const updateDetection = next => {
    setDetection(previous => (isSameDetection(previous, next) ? previous : next))
  }

  useEffect(() => {
    if (!enabled) {
      updateDetection(EMPTY_DETECTION)
      return undefined
    }
    if (preference === PLAIN_CODE_LANGUAGE) {
      updateDetection(MANUAL_PLAIN_DETECTION)
      return undefined
    }
    if (preference !== AUTO_CODE_LANGUAGE) {
      updateDetection({ language: preference, confidence: 1, source: 'manual', candidates: [{ language: preference, confidence: 1 }] })
      return undefined
    }

    let cancelled = false
    const timer = window.setTimeout(() => {
      import('./codeLanguageDetection').then(({ detectCodeLanguageFromSource }) => (
        detectCodeLanguageFromSource({ filename, text })
      )).then(result => {
        if (!cancelled) updateDetection(result)
      }).catch(() => {
        if (!cancelled) updateDetection(ERROR_DETECTION)
      })
    }, 180)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [enabled, filename, preference, text])

  return detection
}
