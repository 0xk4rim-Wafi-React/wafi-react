// wafi-console - Pointer-reactive surface wrapper

import { useRef } from 'react'
import type { HTMLAttributes, PointerEvent } from 'react'

export function TiltCard({ className = '', children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  const ref = useRef<HTMLDivElement>(null)

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const element = ref.current
    if (!element) return
    const rect = element.getBoundingClientRect()
    const px = (event.clientX - rect.left) / rect.width
    const py = (event.clientY - rect.top) / rect.height
    element.style.setProperty('--mx', `${px * 100}%`)
    element.style.setProperty('--my', `${py * 100}%`)
    element.style.setProperty('--rx', `${(0.5 - py) * 5}deg`)
    element.style.setProperty('--ry', `${(px - 0.5) * 7}deg`)
  }

  const reset = () => {
    const element = ref.current
    if (!element) return
    element.style.removeProperty('--rx')
    element.style.removeProperty('--ry')
  }

  return (
    <div
      ref={ref}
      className={`tilt ${className}`.trim()}
      onPointerMove={onPointerMove}
      onPointerLeave={reset}
      {...rest}
    >
      {children}
    </div>
  )
}
