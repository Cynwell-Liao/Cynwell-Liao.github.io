import { safeParse } from 'zod'
import en from 'zod/v4/locales/en.js'

import type { z } from 'zod/mini'

// Mini omits default messages. Keep the standard ZodError and field diagnostics.
const { localeError } = en()

const formatIssuePath = (path: PropertyKey[]): string =>
  path.length > 0 ? path.map(String).join('.') : '<root>'

export const parseContent = <Schema extends z.ZodMiniType>(
  schema: Schema,
  input: unknown,
  sourcePath: string
): z.output<Schema> => {
  const result = safeParse(schema, input, { error: localeError })

  if (!result.success) {
    const issueSummary = result.error.issues
      .map((issue) => `${formatIssuePath(issue.path)}: ${issue.message}`)
      .join('; ')

    throw new Error(`Invalid ${sourcePath}: ${issueSummary}`, {
      cause: result.error,
    })
  }

  return result.data
}
