import { z } from 'zod/mini'

import { hexColorSchema, httpsUrlSchema, nonBlankTextSchema } from './primitives'

export const educationItemSchema = z
  .strictObject({
    institution: nonBlankTextSchema,
    location: z.optional(nonBlankTextSchema),
    degree: nonBlankTextSchema,
    duration: nonBlankTextSchema,
    achievements: z.array(nonBlankTextSchema).check(z.minLength(1)),
    logoUrl: z.optional(httpsUrlSchema),
    color: z.optional(hexColorSchema),
  })
  .check(
    z.superRefine((item, context) => {
      const seenAchievements = new Set<string>()
      item.achievements.forEach((achievement, index) => {
        const normalizedAchievement = achievement.toLocaleLowerCase('en-US')
        if (seenAchievements.has(normalizedAchievement)) {
          context.addIssue({
            code: 'custom',
            message: 'Education achievements must be unique (case-insensitive)',
            path: ['achievements', index],
          })
        }
        seenAchievements.add(normalizedAchievement)
      })
    })
  )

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
