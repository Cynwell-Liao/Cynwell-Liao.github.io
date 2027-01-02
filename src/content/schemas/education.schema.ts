import { z } from 'zod/mini'

import {
  hexColorSchema,
  httpsUrlSchema,
  nonBlankTextSchema,
  uniqueTextListSchema,
} from './primitives'

const educationItemSchema = z.strictObject({
  institution: nonBlankTextSchema,
  degree: nonBlankTextSchema,
  achievements: uniqueTextListSchema('Education achievements'),
  logoUrl: z.optional(httpsUrlSchema),
  color: z.optional(hexColorSchema),
})

export const educationSchema = z
  .array(educationItemSchema)
  .check(z.minLength(1))
  .check(
    z.superRefine((education, context) => {
      const seenInstitutions = new Set<string>()

      education.forEach((item, index) => {
        const normalizedInstitution = item.institution.toLocaleLowerCase('en-US')

        if (seenInstitutions.has(normalizedInstitution)) {
          context.addIssue({
            code: 'custom',
            message: 'Education institutions must be unique (case-insensitive)',
            path: [index, 'institution'],
          })
        }

        seenInstitutions.add(normalizedInstitution)
      })
    })
  )
