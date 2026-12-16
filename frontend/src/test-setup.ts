import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

afterEach(() => {
  cleanup()
  localStorage.clear()
})

// Dates follow the browser's language (src/dates.ts); tests read British English unless they say otherwise.
Object.defineProperty(navigator, 'language', { value: 'en-GB', configurable: true })
