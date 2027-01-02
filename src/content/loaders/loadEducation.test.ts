import { describe, expect, it } from 'vitest'

import { getRequired } from '../../test/getRequired'

import { createValidEducation } from './content.fixture'
import { parseEducation } from './loadEducation'

describe('education content', () => {
  it('parses a valid education fixture', () => {
    expect(parseEducation(createValidEducation())).toEqual(createValidEducation())
  })

  it('accepts education entries without a logo', () => {
    const item = {
      ...getRequired(createValidEducation(), 0, 'education fixture'),
      logoUrl: undefined,
    }

    expect(parseEducation([item])).toEqual([item])
  })

  it.each([
    ['an empty collection', []],
    ['empty achievements', [{ ...createValidEducation()[0], achievements: [] }]],
    [
      'a whitespace-only institution',
      [{ ...createValidEducation()[0], institution: '   ' }],
    ],
    [
      'a non-HTTPS logo',
      [{ ...createValidEducation()[0], logoUrl: 'http://example.com/logo.png' }],
    ],
    ['the removed icon field', [{ ...createValidEducation()[0], icon: 'typescript' }]],
    [
      'the removed location field',
      [{ ...createValidEducation()[0], location: 'Example City' }],
    ],
    [
      'the removed duration field',
      [{ ...createValidEducation()[0], duration: '2022 — 2024' }],
    ],
    ['an invalid color', [{ ...createValidEducation()[0], color: 'blue' }]],
    ['an unknown property', [{ ...createValidEducation()[0], unexpected: true }]],
  ])('rejects %s', (_description, input) => {
    expect(() => parseEducation(input)).toThrow(
      /Invalid content\/data\/education\.json/
    )
  })

  it('rejects institution names that differ only by case', () => {
    const item = getRequired(createValidEducation(), 0, 'education fixture')

    expect(() =>
      parseEducation([
        item,
        {
          ...item,
          institution: item.institution.toLocaleUpperCase('en-US'),
        },
      ])
    ).toThrow(/Education institutions must be unique \(case-insensitive\)/)
  })

  it('rejects duplicate achievements case-insensitively', () => {
    const item = getRequired(createValidEducation(), 0, 'education fixture')
    const achievement = getRequired(item.achievements, 0, 'achievement fixture')
    item.achievements.push(achievement.toLocaleUpperCase('en-US'))

    expect(() => parseEducation([item])).toThrow(
      /Education achievements must be unique \(case-insensitive\)/
    )
  })
})
