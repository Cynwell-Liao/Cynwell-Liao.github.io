import { z } from 'zod/mini'

import { isIconKey } from '@shared/lib/icons/iconKeys'
import type { IconKey } from '@shared/lib/icons/iconKeys'
import { isSectionFragment } from '@shared/lib/navigation'
import type { SectionFragment } from '@shared/lib/navigation'

export const nonBlankTextSchema = z
  .string()
  .check(z.trim(), z.minLength(1, 'Must contain non-whitespace text'))

export const uniqueTextListSchema = (label: string) =>
  z.array(nonBlankTextSchema).check(
    z.minLength(1),
    z.superRefine((items, context) => {
      const seen = new Set<string>()
      items.forEach((item, index) => {
        const normalized = item.toLocaleLowerCase('en-US')
        if (seen.has(normalized)) {
          context.addIssue({
            code: 'custom',
            message: label + ' must be unique (case-insensitive)',
            path: [index],
          })
        }
        seen.add(normalized)
      })
    })
  )

export const httpsUrlSchema = z.pipe(
  nonBlankTextSchema,
  z.url({ protocol: /^https$/, error: 'Must use the HTTPS protocol' })
)

export const hexColorSchema = nonBlankTextSchema.check(
  z.regex(/^#[0-9a-f]{6}$/iu, 'Must be a six-digit hexadecimal color')
)

export const positiveDimensionSchema = z
  .int('Must be a whole number')
  .check(z.positive('Must be positive'))

export const navigationFragmentSchema = z.custom<SectionFragment>(
  isSectionFragment,
  'Must reference a known portfolio section'
)

export const iconKeySchema = z.custom<IconKey>(
  isIconKey,
  'Must reference a registered icon'
)
