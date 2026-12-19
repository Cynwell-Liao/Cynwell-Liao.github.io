import { describe, expect, it } from 'vitest'

import { cn } from './cn'

describe('cn', () => {
  it('combines conditional classes and resolves Tailwind conflicts', () => {
    const classes = cn('px-2 text-sm', ['px-4', { block: true, hidden: false }])
    expect(new Set(classes.split(' '))).toEqual(new Set(['text-sm', 'px-4', 'block']))
  })
})
