import { renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { setMockReducedMotion } from '../../../test/setup'

import { useReveal } from './useReveal'

describe('useReveal', () => {
  it('leaves content visible without a viewport trigger under reduced motion', () => {
    setMockReducedMotion(true)
    const { result } = renderHook(() => useReveal('x', 20))
    expect(result.current.initial).toBeUndefined()
    expect(result.current.whileInView).toBeUndefined()
  })

  it('reveals even a partially visible section on its first intersection', () => {
    setMockReducedMotion(false)
    const { result } = renderHook(() => useReveal('x', 20))
    expect(result.current.initial).toMatchObject({ opacity: 0, x: 20 })
    expect(result.current.viewport).toMatchObject({ once: true, amount: 'some' })
    expect(result.current.whileInView).toMatchObject({ opacity: 1, x: 0 })
  })
})
