import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { createElement, Fragment } from 'react'
import { afterEach, beforeEach, vi } from 'vitest'

import type { ComponentType, ReactNode, Ref } from 'react'

const TRANSIENT_MOTION_PROPS = [
  'initial',
  'animate',
  'onAnimationComplete',
  'exit',
  'whileInView',
  'whileHover',
  'whileFocus',
  'whileTap',
  'whileDrag',
  'variants',
  'transition',
  'viewport',
  'layout',
  'drag',
  'dragConstraints',
  'dragControls',
  'dragElastic',
  'dragListener',
  'dragMomentum',
] as const

type MockMotionProps = {
  [key: string]: unknown
  children?: ReactNode
  ref?: Ref<HTMLElement>
}

let reducedMotion = true

export function setMockReducedMotion(value: boolean) {
  reducedMotion = value
}

const stripTransientMotionProps = (props: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(props).filter(
      ([key]) =>
        !TRANSIENT_MOTION_PROPS.includes(key as (typeof TRANSIENT_MOTION_PROPS)[number])
    )
  )

vi.mock('framer-motion', () => {
  const componentCache = new Map<string, ComponentType<MockMotionProps>>()
  const motion = new Proxy(
    {},
    {
      get: (_, key: string | symbol) => {
        const tagName = typeof key === 'string' ? key : 'div'
        const cachedComponent = componentCache.get(tagName)
        if (cachedComponent) {
          return cachedComponent
        }

        const MockMotionComponent = ({
          children,
          ref,
          ...restProps
        }: MockMotionProps) =>
          createElement(
            tagName,
            { ...stripTransientMotionProps(restProps), ref },
            children ?? null
          )
        MockMotionComponent.displayName = `MockMotion.${tagName}`
        componentCache.set(tagName, MockMotionComponent)
        return MockMotionComponent
      },
    }
  )

  const Passthrough = ({ children }: { children?: ReactNode }) =>
    createElement(Fragment, null, children)

  return {
    AnimatePresence: Passthrough,
    domAnimation: {},
    LazyMotion: Passthrough,
    m: motion,
    motion,
    MotionConfig: Passthrough,
    useDragControls: () => ({
      start: () => undefined,
      stop: () => undefined,
      cancel: () => undefined,
    }),
    useReducedMotion: () => reducedMotion,
    useScroll: () => ({
      scrollY: { get: () => window.scrollY, on: () => () => undefined },
    }),
  }
})

Object.defineProperty(window, 'matchMedia', {
  configurable: true,
  writable: true,
  value: (query: string): MediaQueryList =>
    Object.assign(new EventTarget(), {
      matches: false,
      media: query,
      onchange: null,
    }) as unknown as MediaQueryList,
})

class ResizeObserverMock implements ResizeObserver {
  observe() {
    return undefined
  }

  unobserve() {
    return undefined
  }

  disconnect() {
    return undefined
  }
}

Object.defineProperty(globalThis, 'ResizeObserver', {
  configurable: true,
  value: ResizeObserverMock,
  writable: true,
})

Object.defineProperty(window.navigator, 'userActivation', {
  configurable: true,
  writable: true,
  value: {
    hasBeenActive: true,
    isActive: true,
  },
})

beforeEach(() => {
  reducedMotion = true
  Object.defineProperty(window.navigator, 'userActivation', {
    configurable: true,
    writable: true,
    value: {
      hasBeenActive: true,
      isActive: true,
    },
  })
})

afterEach(() => {
  cleanup()
  localStorage.clear()
  sessionStorage.clear()
  document.documentElement.className = ''
  document.documentElement.removeAttribute('style')
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})
