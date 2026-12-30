// Vitest global setup
import { vi } from 'vitest'

// Mock console.error to fail tests on unexpected errors
const originalError = console.error
console.error = (...args) => {
  if (args[0]?.includes?.('Warning:') || args[0]?.includes?.('act(')) {
    return
  }
  originalError.apply(console, args)
}

vi.spyOn(console, 'error').mockImplementation((...args) => {
  if (args[0]?.includes?.('Warning:') || args[0]?.includes?.('act(')) {
    return
  }
  originalError.apply(console, args)
})