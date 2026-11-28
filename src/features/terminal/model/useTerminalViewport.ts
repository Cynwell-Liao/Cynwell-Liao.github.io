import { useEffect, useState } from 'react'

interface TerminalViewport {
  width: number
  height: number
  offsetLeft: number
  offsetTop: number
}

const MOBILE_QUERY = '(max-width: 639px), (hover: none) and (pointer: coarse)'
const TOUCH_QUERY = '(any-pointer: coarse), (pointer: coarse)'

function readViewport(previous: TerminalViewport | null): TerminalViewport {
  const viewport = window.visualViewport
  // Follow the keyboard and browser chrome, but leave manual pinch zoom alone.
  if (viewport && Math.abs(viewport.scale - 1) > 0.01 && previous) return previous

  const next =
    viewport && Math.abs(viewport.scale - 1) <= 0.01
      ? {
          width: viewport.width,
          height: viewport.height,
          offsetLeft: viewport.offsetLeft,
          // During keyboard dismissal, the height can recover before the old
          // pan offset clears. Keep the visible area inside the layout viewport.
          offsetTop: Math.max(
            0,
            Math.min(
              viewport.offsetTop,
              (document.documentElement.clientHeight || window.innerHeight) -
                viewport.height
            )
          ),
        }
      : {
          width: window.innerWidth,
          height: window.innerHeight,
          offsetLeft: 0,
          offsetTop: 0,
        }

  return previous &&
    previous.width === next.width &&
    previous.height === next.height &&
    previous.offsetLeft === next.offsetLeft &&
    previous.offsetTop === next.offsetTop
    ? previous
    : next
}

export function useTerminalViewport() {
  const [mobileQuery] = useState(() => window.matchMedia(MOBILE_QUERY))
  const [touchQuery] = useState(() => window.matchMedia(TOUCH_QUERY))
  const [isMobile, setIsMobile] = useState(() => mobileQuery.matches)
  const [touchCapable, setTouchCapable] = useState(() => touchQuery.matches)
  const [viewport, setViewport] = useState(() => readViewport(null))

  useEffect(() => {
    const visualViewport = window.visualViewport
    let frame: number | null = null
    const scheduleUpdate = () => {
      if (frame !== null) return
      frame = requestAnimationFrame(() => {
        frame = null
        setIsMobile(mobileQuery.matches)
        setTouchCapable(touchQuery.matches)
        setViewport(readViewport)
      })
    }

    mobileQuery.addEventListener('change', scheduleUpdate)
    touchQuery.addEventListener('change', scheduleUpdate)
    window.addEventListener('resize', scheduleUpdate)
    visualViewport?.addEventListener('resize', scheduleUpdate)
    visualViewport?.addEventListener('scroll', scheduleUpdate)
    return () => {
      mobileQuery.removeEventListener('change', scheduleUpdate)
      touchQuery.removeEventListener('change', scheduleUpdate)
      window.removeEventListener('resize', scheduleUpdate)
      visualViewport?.removeEventListener('resize', scheduleUpdate)
      visualViewport?.removeEventListener('scroll', scheduleUpdate)
      if (frame !== null) cancelAnimationFrame(frame)
    }
  }, [mobileQuery, touchQuery])

  return { isMobile, touchCapable, viewport }
}
