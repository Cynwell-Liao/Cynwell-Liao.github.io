import { m } from 'framer-motion'
import { FiExternalLink, FiGithub } from 'react-icons/fi'

import { getMotionBrandColorStyle } from '@shared/lib/brand'
import { useCardReveal } from '@shared/lib/motion'
import { usePointerFeedback } from '@shared/lib/pointer/usePointerFeedback'
import { BrandHeading } from '@shared/ui/BrandHeading'
import { CardDetails } from '@shared/ui/CardDetails'

import { ProjectActionLink } from './ProjectActionLink'

import type { Project } from '../model/project.types'

interface ProjectCardProps {
  project: Project
  revealDelay: number
  liveLabel: string
  sourceLabel: string
}

export function ProjectCard({
  project,
  revealDelay,
  liveLabel,
  sourceLabel,
}: ProjectCardProps) {
  const { pointerActive, pointerFeedbackHandlers } = usePointerFeedback()

  return (
    <m.article
      {...useCardReveal(revealDelay)}
      {...(project.logoColor
        ? { style: getMotionBrandColorStyle(project.logoColor) }
        : {})}
      className="glass-panel flex h-full flex-col p-8"
      data-pointer-hover={pointerActive}
      {...pointerFeedbackHandlers}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-3xl opacity-0 transition-opacity duration-500 in-data-[pointer-hover=true]:opacity-10"
        style={{
          background:
            'radial-gradient(circle at top right, var(--brand-color, #e384b2), transparent 70%)',
        }}
      />

      <div className="relative z-10 flex h-full flex-col">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <BrandHeading logoUrl={project.logoUrl} title={project.title} />
          {project.liveUrl || project.repoUrl ? (
            <div className="flex items-center gap-3">
              {project.liveUrl ? (
                <ProjectActionLink
                  href={project.liveUrl}
                  icon={FiExternalLink}
                  label={liveLabel}
                  projectTitle={project.title}
                />
              ) : null}
              {project.repoUrl ? (
                <ProjectActionLink
                  href={project.repoUrl}
                  icon={FiGithub}
                  label={sourceLabel}
                  projectTitle={project.title}
                />
              ) : null}
            </div>
          ) : null}
        </div>

        <CardDetails description={project.summary} items={project.highlights} />
      </div>
    </m.article>
  )
}
