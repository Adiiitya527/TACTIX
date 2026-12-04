import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/ · https://vitest.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  test: {
    // Engine and render maths are pure TS; no DOM needed for unit tests.
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
