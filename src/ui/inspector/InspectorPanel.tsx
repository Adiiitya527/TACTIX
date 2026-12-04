import { useUiStore } from '../../state/uiStore'
import { PlayerInspector } from './PlayerInspector'

/** Right-hand inspector: the selected player's setup, or a hint. */
export function InspectorPanel() {
  const selectedId = useUiStore((s) => s.selectedPlayerId)

  return (
    <aside aria-label="Inspector" className="flex h-full flex-col border-l border-line bg-surface">
      <header className="flex items-center border-b border-line px-5 py-4">
        <h2 className="text-sm font-semibold tracking-wide">Inspector</h2>
        {selectedId !== null && (
          <button
            type="button"
            onClick={() => useUiStore.getState().selectPlayer(null)}
            className="ml-auto text-xs text-faint hover:text-ink"
            aria-label="Clear selection (Escape)"
          >
            Esc ✕
          </button>
        )}
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {selectedId === null ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 px-8 text-center">
            <p className="text-sm text-muted">No player selected</p>
            <p className="text-xs leading-relaxed text-faint">
              Click a player to edit him. In the Edit view you can drag players to move their base slots.
            </p>
          </div>
        ) : (
          <PlayerInspector key={selectedId} playerId={selectedId} />
        )}
      </div>
    </aside>
  )
}
