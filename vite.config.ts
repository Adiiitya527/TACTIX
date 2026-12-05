import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/ · https://vitest.dev/config/
// Run tests via `npm run test` (scripts/vitest.mjs), not bare `npx vitest`:
// the wrapper fixes a Windows drive-letter-case issue.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    // The lazily loaded 3D chunk is ~960 kB, almost all of it three.js; warn only beyond that.
    chunkSizeWarningLimit: 1024,
  },
  test: {
    // Engine and render maths are pure TS; no DOM needed for unit tests.
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
