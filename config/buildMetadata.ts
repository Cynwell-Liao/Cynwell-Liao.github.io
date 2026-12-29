import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'

import { z } from 'zod'

const repositoryRoot = process.cwd()

const nonBlankText = z.string().trim().min(1)
// SemVer 2.0.0 grammar with the optional v prefix accepted by readAppVersion.
// https://semver.org/spec/v2.0.0.html#is-there-a-suggested-regular-expression-regex-to-check-a-semver-string
const semanticVersion =
  /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/u

const packageJsonSchema = z.object({
  version: nonBlankText.regex(semanticVersion, 'must be a semantic version'),
})
const siteMetadataSchema = z.strictObject({
  name: nonBlankText,
  title: nonBlankText,
  siteUrl: nonBlankText.refine((value) => {
    try {
      return new URL(value).protocol === 'https:'
    } catch {
      return false
    }
  }, 'must be an absolute HTTPS URL'),
  description: nonBlankText,
  keywords: nonBlankText,
  ogImage: nonBlankText.refine((value) => {
    try {
      return new URL(value, 'https://example.com').protocol === 'https:'
    } catch {
      return false
    }
  }, 'must be a relative path or an HTTPS URL'),
  googleSiteVerification: nonBlankText,
  jobTitle: nonBlankText,
  worksFor: nonBlankText,
  sameAs: z.array(
    z.url({ protocol: /^https$/, error: 'must be an absolute HTTPS URL' })
  ),
})

export interface SiteMetadata {
  readonly name: string
  readonly title: string
  readonly description: string
  readonly keywords: string
  readonly googleSiteVerification: string
  readonly siteUrl: string
  readonly canonicalUrl: string
  readonly ogImageUrl: string
  readonly structuredDataJson: string
}

const parseJsonFile = <T>(filePath: string, schema: z.ZodType<T>, label: string): T => {
  let value: unknown

  try {
    value = JSON.parse(readFileSync(filePath, 'utf8')) as unknown
  } catch (cause) {
    throw new Error(`Unable to read ${label} at ${filePath}`, { cause })
  }

  const result = schema.safeParse(value)
  if (!result.success) {
    throw new Error(`${label} is invalid:\n${z.prettifyError(result.error)}`, {
      cause: result.error,
    })
  }

  return result.data
}

export function readBadgeOrigins(
  profilePath = path.join(repositoryRoot, 'src', 'content', 'data', 'profile.json')
) {
  const { certifications } = parseJsonFile(
    profilePath,
    z.object({
      certifications: z.array(z.object({ imageUrl: z.url({ protocol: /^https$/ }) })),
    }),
    'content/data/profile.json'
  )
  // Limit speculative connections even if future badges use many providers.
  return [
    ...new Set(certifications.map(({ imageUrl }) => new URL(imageUrl).origin)),
  ].slice(0, 2)
}

export const readAppVersion = (
  packageJsonPath = path.join(repositoryRoot, 'package.json')
): string => {
  const { version } = parseJsonFile(packageJsonPath, packageJsonSchema, 'package.json')

  return version.startsWith('v') ? version : `v${version}`
}

export const resolveSiteMetadataPath = (root = repositoryRoot): string => {
  const centralizedPath = path.join(root, 'src', 'content', 'data', 'site.json')
  return existsSync(centralizedPath)
    ? centralizedPath
    : path.join(root, 'site-meta.json')
}

export const readSiteMetadata = (
  siteMetadataPath = resolveSiteMetadataPath()
): SiteMetadata => {
  const rawMetadata = parseJsonFile(
    siteMetadataPath,
    siteMetadataSchema,
    'content/data/site.json'
  )
  const siteUrl = new URL(rawMetadata.siteUrl)
  siteUrl.hash = ''
  siteUrl.search = ''
  siteUrl.pathname = siteUrl.pathname.replace(/\/+$/, '')

  const normalizedSiteUrl = siteUrl.href.replace(/\/+$/, '')
  const canonicalUrl = `${normalizedSiteUrl}/`

  return Object.freeze({
    name: rawMetadata.name,
    title: rawMetadata.title,
    description: rawMetadata.description,
    keywords: rawMetadata.keywords,
    googleSiteVerification: rawMetadata.googleSiteVerification,
    siteUrl: normalizedSiteUrl,
    canonicalUrl,
    ogImageUrl: new URL(rawMetadata.ogImage, canonicalUrl).href,
    structuredDataJson: JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Person',
      name: rawMetadata.name,
      jobTitle: rawMetadata.jobTitle,
      url: canonicalUrl,
      worksFor: {
        '@type': 'Organization',
        name: rawMetadata.worksFor,
      },
      sameAs: rawMetadata.sameAs,
    })
      .replace(/</g, '\\u003c')
      .replace(/>/g, '\\u003e')
      .replace(/&/g, '\\u0026'),
  })
}

export const escapeHtml = (value: string): string =>
  value.replace(
    /[&<>"']/g,
    (character) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[character] ?? character
  )

export const injectSiteMetadata = (html: string, metadata: SiteMetadata): string => {
  const replacements = new Map<string, string>([
    ['__SITE_NAME__', metadata.name],
    ['__SITE_TITLE__', metadata.title],
    ['__SITE_DESCRIPTION__', metadata.description],
    ['__SITE_KEYWORDS__', metadata.keywords],
    ['__SITE_URL__', metadata.siteUrl],
    ['__SITE_CANONICAL_URL__', metadata.canonicalUrl],
    ['__SITE_OG_IMAGE__', metadata.ogImageUrl],
    ['__SITE_GOOGLE_VERIFICATION__', metadata.googleSiteVerification],
  ])

  const unresolved = new Set<string>()
  const transformedHtml = html.replace(/__[A-Z][A-Z0-9_]*?__/g, (placeholder) => {
    if (placeholder === '__SITE_STRUCTURED_DATA__') return metadata.structuredDataJson
    const value = replacements.get(placeholder)
    if (value !== undefined) return escapeHtml(value)
    unresolved.add(placeholder)
    return placeholder
  })
  if (unresolved.size > 0) {
    throw new Error(
      `Unresolved HTML metadata placeholders: ${[...unresolved].join(', ')}`
    )
  }

  return transformedHtml
}
