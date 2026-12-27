import { z } from 'zod/mini'

import {
  httpsUrlSchema,
  navigationFragmentSchema,
  nonBlankTextSchema,
  positiveDimensionSchema,
} from './primitives'

const certificationSchema = z.strictObject({
  credentialUrl: httpsUrlSchema,
  imageUrl: httpsUrlSchema,
  imageAlt: nonBlankTextSchema,
  imageWidth: z.optional(positiveDimensionSchema),
  imageHeight: z.optional(positiveDimensionSchema),
})

const navLinkSchema = z.strictObject({
  label: nonBlankTextSchema,
  href: navigationFragmentSchema,
})

const aboutSchema = z.strictObject({
  headingLead: nonBlankTextSchema,
  headingAccent: nonBlankTextSchema,
  intro: nonBlankTextSchema,
  paragraphs: z.array(nonBlankTextSchema).check(z.minLength(1)),
})

const heroSchema = z.strictObject({
  terminalPath: nonBlankTextSchema,
  terminalDirectories: z.array(nonBlankTextSchema).check(z.minLength(1)),
  certificationsHeading: nonBlankTextSchema,
})

const labelsSchema = z.strictObject({
  techStackSectionEyebrow: nonBlankTextSchema,
  techStackSectionTitle: nonBlankTextSchema,
  techStackSectionDescription: nonBlankTextSchema,
  projectsSectionEyebrow: nonBlankTextSchema,
  projectsSectionTitle: nonBlankTextSchema,
  projectsSectionDescription: nonBlankTextSchema,
  projectLiveLabel: nonBlankTextSchema,
  projectSourceLabel: nonBlankTextSchema,
  educationSectionEyebrow: nonBlankTextSchema,
  educationSectionTitle: nonBlankTextSchema,
  educationSectionDescription: nonBlankTextSchema,
})

export const profileSchema = z
  .strictObject({
    name: nonBlankTextSchema,
    brandName: nonBlankTextSchema,
    title: nonBlankTextSchema,
    githubUsername: nonBlankTextSchema,
    githubUrl: httpsUrlSchema,
    repositoryUrl: httpsUrlSchema,
    linkedinUrl: httpsUrlSchema,
    about: aboutSchema,
    hero: heroSchema,
    certifications: z.array(certificationSchema).check(z.minLength(1)),
    navLinks: z.array(navLinkSchema).check(z.minLength(1)),
    labels: labelsSchema,
  })
  .check(
    z.superRefine((rawProfile, context) => {
      const seenTargets = new Set<string>()
      const seenCredentials = new Set<string>()

      rawProfile.certifications.forEach((certification, index) => {
        let normalizedUrl: string
        try {
          normalizedUrl = new URL(certification.credentialUrl).href
        } catch {
          // The field schema already reports malformed URLs at their exact path.
          return
        }
        if (seenCredentials.has(normalizedUrl)) {
          context.addIssue({
            code: 'custom',
            message: 'Certification credential URLs must be unique',
            path: ['certifications', index, 'credentialUrl'],
          })
        }
        seenCredentials.add(normalizedUrl)
      })

      rawProfile.navLinks.forEach((link, index) => {
        const normalizedTarget = link.href.toLocaleLowerCase('en-US')

        if (seenTargets.has(normalizedTarget)) {
          context.addIssue({
            code: 'custom',
            message: 'Navigation targets must be unique (case-insensitive)',
            path: ['navLinks', index, 'href'],
          })
        }

        seenTargets.add(normalizedTarget)
      })
    })
  )
