import { useEffect } from 'react'
import { useUiStore } from '../state/uiStore'

function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
  )
}

/**
 * Global shortcuts, ignored while the user is typing in a field:
 * C toggles edit ↔ tactical camera; Escape clears the player selection.
 */
export function useGlobalHotkeys(): void {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || isTyping(e.target)) return
      if (e.key === 'c' || e.key === 'C') useUiStore.getState().toggleCameraMode()
      else if (e.key === 'Escape') useUiStore.getState().selectPlayer(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
}
