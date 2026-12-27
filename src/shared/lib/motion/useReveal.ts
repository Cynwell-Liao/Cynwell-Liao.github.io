import { useReducedMotion } from 'framer-motion'

import type { MotionProps } from 'framer-motion'

export function useReveal(axis: 'x' | 'y', distance: number): MotionProps {
  const reducedMotion = useReducedMotion()
  if (reducedMotion) return {}

  // Even a single intersection must reveal content taller than the viewport.
  return {
    initial: { opacity: 0, [axis]: distance },
    viewport: { once: true, amount: 'some' },
    whileInView: { opacity: 1, [axis]: 0 },
  }
}

export function useCardReveal(delay: number): MotionProps {
  return {
    ...useReveal('y', 30),
    transition: { duration: 0.6, delay, ease: [0.16, 1, 0.3, 1] },
  }
}
