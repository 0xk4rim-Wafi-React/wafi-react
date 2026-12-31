// wafi-console - Shared-element navigation via the View Transitions API

import { flushSync } from 'react-dom'
import type { NavigateFunction } from 'react-router-dom'

export function navigateWithTransition(navigate: NavigateFunction, path: string): void {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  if (typeof document.startViewTransition !== 'function' || reduce) {
    navigate(path)
    return
  }

  document.startViewTransition(() => {
    flushSync(() => navigate(path))
  })
}
