// Launches Vitest with a normalised working directory.
//
// Why: on Windows, VS Code terminals often start with a lowercase drive letter
// ("c:\…"). The Vitest CLI is then loaded via "c:\…\node_modules\vitest" while
// test files import it via "C:\…\node_modules\vitest", so Node creates two
// instances and every suite fails with
// "TypeError: Cannot read properties of undefined (reading 'config')".
// Re-launching from the canonical (uppercase drive) path avoids the split.
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const normalise = (p) => p.replace(/^[a-z]:/, (d) => d.toUpperCase())

const root = normalise(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'))
const cli = path.join(root, 'node_modules', 'vitest', 'vitest.mjs')

const result = spawnSync(process.execPath, [cli, ...process.argv.slice(2)], {
  cwd: root,
  stdio: 'inherit',
})
process.exit(result.status ?? 1)
