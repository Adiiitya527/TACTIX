import { useEffect } from 'react'
import { usePlaybackStore } from '../state/playbackStore'
import { useUiStore } from '../state/uiStore'

function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
  )
}

/**
 * Global shortcuts, ignored while the user is typing in a field:
 * C toggles edit ↔ tactical camera; Escape clears the player selection;
 * Space plays/pauses in simulate mode.
 */
export function useGlobalHotkeys(): void {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || isTyping(e.target)) return
      if (e.key === 'c' || e.key === 'C') useUiStore.getState().toggleCameraMode()
      else if (e.key === 'Escape') useUiStore.getState().selectPlayer(null)
      else if (e.key === ' ' && usePlaybackStore.getState().mode === 'simulate') {
        // Not on a focused button, where Space already means "click".
        if (e.target instanceof HTMLButtonElement) return
        e.preventDefault()
        usePlaybackStore.getState().togglePlaying()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
}
