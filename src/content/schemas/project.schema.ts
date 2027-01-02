import { z } from 'zod/mini'

import {
  hexColorSchema,
  httpsUrlSchema,
  nonBlankTextSchema,
  uniqueTextListSchema,
} from './primitives'

const projectIdSchema = nonBlankTextSchema.check(
  z.regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/iu,
    'Must be a slug containing only letters, numbers, and single hyphens'
  )
)

const projectSchema = z.strictObject({
  id: projectIdSchema,
  title: nonBlankTextSchema,
  summary: nonBlankTextSchema,
  highlights: uniqueTextListSchema('Project highlights'),
  logoUrl: z.optional(httpsUrlSchema),
  logoColor: z.optional(hexColorSchema),
  repoUrl: z.optional(httpsUrlSchema),
  liveUrl: z.optional(httpsUrlSchema),
})

export const projectsSchema = z
  .array(projectSchema)
  .check(z.minLength(1))
  .check(
    z.superRefine((projects, context) => {
      const seenIds = new Set<string>()

      projects.forEach((project, index) => {
        const normalizedId = project.id.toLocaleLowerCase('en-US')

        if (seenIds.has(normalizedId)) {
          context.addIssue({
            code: 'custom',
            message: 'Project IDs must be unique (case-insensitive)',
            path: [index, 'id'],
          })
        }

        seenIds.add(normalizedId)
      })
    })
  )
