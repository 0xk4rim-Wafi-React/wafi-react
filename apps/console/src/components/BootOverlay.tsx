// wafi-console - First-load secure link overlay

import { useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'

const STORAGE_KEY = 'wafi_booted'

export function BootOverlay() {
  const reduce = useReducedMotion()
  const [visible, setVisible] = useState(() => {
    if (typeof window === 'undefined') return false
    if (reduce) return false
    return sessionStorage.getItem(STORAGE_KEY) !== '1'
  })

  useEffect(() => {
    if (!visible) return
    sessionStorage.setItem(STORAGE_KEY, '1')
    const timeout = window.setTimeout(() => setVisible(false), 1250)
    return () => window.clearTimeout(timeout)
  }, [visible])

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="boot-layer"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.45, ease: 'easeInOut' }}
          aria-hidden="true"
        >
          <div className="boot-scan" />
          <motion.div
            className="boot-panel"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          >
            <p className="boot-kicker">WAFI//REACT · IRON DOME</p>
            <p className="boot-title">Secure link established</p>
            <div className="boot-bar">
              <motion.span
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.95, ease: 'easeInOut' }}
              />
            </div>
            <p className="boot-meta">JWS ED25519 · JWKS VERIFIED · RBAC READY</p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
