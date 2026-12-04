/** Right-hand inspector. Placeholder until player selection lands in M2. */
export function InspectorPanel() {
  return (
    <aside aria-label="Inspector" className="flex h-full flex-col border-l border-line bg-surface">
      <header className="border-b border-line px-5 py-4">
        <h2 className="text-sm font-semibold tracking-wide">Inspector</h2>
      </header>
      <div className="flex flex-1 flex-col items-center justify-center gap-2 px-8 text-center">
        <p className="text-sm text-muted">No player selected</p>
        <p className="text-xs leading-relaxed text-faint">
          Selecting a player to see his role, attributes and the reasons behind his position arrives in a later
          milestone.
        </p>
      </div>
    </aside>
  )
}
