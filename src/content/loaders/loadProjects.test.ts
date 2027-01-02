import { describe, expect, it } from 'vitest'
import { ZodError } from 'zod'

import { getRequired } from '../../test/getRequired'

import { createValidProjects } from './content.fixture'
import { parseProjects } from './loadProjects'

describe('projects content', () => {
  it('parses and trims a valid project fixture', () => {
    const input = createValidProjects()
    getRequired(input, 0, 'project fixture').title = '  Example Project  '

    expect(parseProjects(input)).toEqual([
      {
        ...createValidProjects()[0],
        title: 'Example Project',
      },
    ])
  })

  it.each([
    ['an empty collection', []],
    ['empty highlights', [{ ...createValidProjects()[0], highlights: [] }]],
    [
      'the removed stack field',
      [{ ...createValidProjects()[0], stack: ['TypeScript'] }],
    ],
    ['an invalid slug', [{ ...createValidProjects()[0], id: 'not a slug' }]],
    [
      'a non-HTTPS URL',
      [{ ...createValidProjects()[0], repoUrl: 'http://example.com/repository' }],
    ],
    ['an unknown property', [{ ...createValidProjects()[0], unexpected: true }]],
  ])('rejects %s', (_description, input) => {
    expect(() => parseProjects(input)).toThrow(/Invalid content\/data\/projects\.json/)
  })

  it('rejects project IDs that differ only by case', () => {
    const project = getRequired(createValidProjects(), 0, 'project fixture')

    expect(() =>
      parseProjects([project, { ...project, id: project.id.toUpperCase() }])
    ).toThrow(/Project IDs must be unique \(case-insensitive\)/)
  })

  it('rejects duplicate project highlights case-insensitively', () => {
    const project = getRequired(createValidProjects(), 0, 'project fixture')
    const highlight = getRequired(project.highlights, 0, 'project highlight')
    project.highlights.push(highlight.toLocaleUpperCase('en-US'))

    expect(() => parseProjects([project])).toThrow(/Project highlights must be unique/)
  })

  it('reports nested and root paths and preserves the Zod error as cause', () => {
    let nestedError: Error | undefined
    let rootError: Error | undefined

    try {
      parseProjects([{ ...createValidProjects()[0], title: '   ' }])
    } catch (error) {
      nestedError = error as Error
    }

    try {
      parseProjects({})
    } catch (error) {
      rootError = error as Error
    }

    expect(nestedError?.message).toContain('0.title')
    expect(nestedError?.cause).toBeInstanceOf(ZodError)
    expect(rootError?.message).toContain('<root>')
    expect(rootError?.cause).toBeInstanceOf(ZodError)
  })
})
