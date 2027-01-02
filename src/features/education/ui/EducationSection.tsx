import { m } from 'framer-motion'

import { getMotionBrandColorStyle } from '@shared/lib/brand'
import { cn } from '@shared/lib/cn'
import { useCardReveal } from '@shared/lib/motion'
import { SECTION_ID } from '@shared/lib/navigation'
import { usePointerFeedback } from '@shared/lib/pointer/usePointerFeedback'
import { BrandHeading } from '@shared/ui/BrandHeading'
import { CardDetails } from '@shared/ui/CardDetails'
import { SectionHeading } from '@shared/ui/SectionHeading'

import type { EducationItem } from '../model/education.types'

interface EducationSectionProps {
  education: readonly EducationItem[]
  headingEyebrow: string
  headingTitle: string
  headingDescription: string
}

function EducationCard({ item, index }: { item: EducationItem; index: number }) {
  const { pointerActive, pointerFeedbackHandlers } = usePointerFeedback()
  const isHero = index === 0

  return (
    <m.article
      {...useCardReveal(index * 0.15)}
      {...(item.color ? { style: getMotionBrandColorStyle(item.color) } : {})}
      className={cn(
        'glass-panel flex flex-col p-8',
        isHero ? 'md:col-span-2' : 'md:col-span-1'
      )}
      data-pointer-hover={pointerActive}
      {...pointerFeedbackHandlers}
    >
      <div
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-0 rounded-3xl opacity-0 transition-opacity duration-500',
          pointerActive && 'opacity-10'
        )}
        style={
          item.color
            ? {
                background:
                  'radial-gradient(circle at top right, var(--brand-color), transparent 70%)',
              }
            : undefined
        }
      />

      <div className="relative z-10 flex h-full flex-col">
        <div className="mb-6">
          <BrandHeading logoUrl={item.logoUrl} title={item.institution} />
        </div>

        <CardDetails description={item.degree} items={item.achievements} />
      </div>
    </m.article>
  )
}

export function EducationSection({
  education,
  headingEyebrow,
  headingTitle,
  headingDescription,
}: EducationSectionProps) {
  return (
    <section
      aria-labelledby="education-heading"
      className="section-wrap relative z-10 scroll-mt-24 py-24"
      id={SECTION_ID.education}
    >
      <div
        aria-hidden="true"
        className="ambient-glow ambient-glow--diffuse absolute top-1/2 left-0 h-96 w-96 text-accent-500/10"
      />

      <SectionHeading
        description={headingDescription}
        eyebrow={headingEyebrow}
        id="education-heading"
        title={headingTitle}
      />

      <div className="relative z-10 mt-12 grid gap-6 md:grid-cols-2 lg:gap-8">
        {education.map((item, index) => (
          <EducationCard index={index} item={item} key={item.institution} />
        ))}
      </div>
    </section>
  )
}
