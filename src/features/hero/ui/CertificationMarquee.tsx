import { useLayoutEffect, useRef, useState } from 'react'
import { FaPause, FaPlay } from 'react-icons/fa'

import { usePointerFeedback } from '@shared/lib/pointer/usePointerFeedback'
import type { CertificationItem } from '@shared/types/portfolio.types'

import type { FocusEvent } from 'react'

interface CertificationMarqueeProps {
  certifications: readonly CertificationItem[]
  heading: string
}

const FOCUS_RING_PADDING_PX = 8
const MARQUEE_LOOP_DURATION_MS = 24_000

function revealBadge(badge: HTMLAnchorElement, viewport: HTMLDivElement) {
  // Cancel any smooth scroll started by the previous focused link before deciding
  // whether this badge is already visible.
  window.scrollTo({ top: window.scrollY, left: window.scrollX, behavior: 'instant' })
  badge.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' })
  const viewportBounds = viewport.getBoundingClientRect()
  const badgeBounds = badge.getBoundingClientRect()
  const leftEdge = viewportBounds.left + FOCUS_RING_PADDING_PX
  const rightEdge = viewportBounds.right - FOCUS_RING_PADDING_PX

  if (badgeBounds.left < leftEdge) {
    viewport.scrollLeft += badgeBounds.left - leftEdge
  } else if (badgeBounds.right > rightEdge) {
    viewport.scrollLeft += badgeBounds.right - rightEdge
  }
}

function revealFocusedBadge(event: FocusEvent<HTMLDivElement>) {
  const badge = event.target
  if (!(badge instanceof HTMLAnchorElement) || !badge.matches(':focus-visible')) {
    return
  }

  const viewport = event.currentTarget
  revealBadge(badge, viewport)
  // Native focus scrolling may resume after the synchronous focus handler.
  // Correct it once on the next frame, only if this badge still owns focus.
  requestAnimationFrame(() => {
    if (document.activeElement === badge) revealBadge(badge, viewport)
  })
}

function resetScrollOnBlur(event: FocusEvent<HTMLDivElement>) {
  if (!event.currentTarget.contains(event.relatedTarget)) {
    event.currentTarget.scrollLeft = 0
  }
}

function CertificationBadge({
  certification,
  fetchPriority,
  isClone,
}: {
  certification: CertificationItem
  fetchPriority: 'auto' | 'high' | 'low'
  isClone: boolean
}) {
  const [hasImageError, setHasImageError] = useState(false)
  const { pointerActive, pointerFeedbackHandlers } = usePointerFeedback()

  return (
    <a
      aria-label={isClone ? undefined : certification.imageAlt}
      className="hero-cert-marquee__badge-link"
      data-pointer-hover={pointerActive || undefined}
      href={certification.credentialUrl}
      {...pointerFeedbackHandlers}
      rel="noreferrer"
      tabIndex={isClone ? -1 : undefined}
      target="_blank"
    >
      {hasImageError ? (
        <span className="flex h-[100px] w-[100px] items-center justify-center p-3 text-center text-xs font-medium text-slate-700 dark:text-slate-200">
          {certification.imageAlt}
        </span>
      ) : (
        <img
          alt={isClone ? '' : certification.imageAlt}
          className="hero-cert-marquee__badge-image"
          decoding="async"
          fetchPriority={fetchPriority}
          height={certification.imageHeight ?? 100}
          loading="eager"
          onError={() => {
            setHasImageError(true)
          }}
          referrerPolicy="no-referrer"
          src={certification.imageUrl}
          width={certification.imageWidth ?? 100}
        />
      )}
    </a>
  )
}

function CertificationList({
  certifications,
  isClone = false,
}: {
  certifications: readonly CertificationItem[]
  isClone?: boolean
}) {
  return (
    <ul
      aria-hidden={isClone || undefined}
      className="hero-cert-marquee__set"
      data-clone={isClone || undefined}
    >
      {certifications.map((certification, index) => (
        <li className="shrink-0" key={certification.credentialUrl}>
          <CertificationBadge
            certification={certification}
            fetchPriority={isClone ? 'low' : index === 0 ? 'high' : 'auto'}
            isClone={isClone}
          />
        </li>
      ))}
    </ul>
  )
}

export function CertificationMarquee({
  certifications,
  heading,
}: CertificationMarqueeProps) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const [pause, setPause] = useState<{ offset: number; wraps: boolean } | null>(null)
  const paused = pause !== null

  function togglePause() {
    const track = trackRef.current
    const viewport = viewportRef.current
    if (!track || !viewport) return
    if (paused) {
      setPause(null)
      return
    }
    // Carry the translated position into native scrolling. Keep the second set
    // only if the viewport spans the end of the loop.
    const bounds = track.getBoundingClientRect()
    const frame = viewport.getBoundingClientRect()
    const offset = Math.max(0, track.offsetLeft + frame.left - bounds.left)
    setPause({
      offset,
      wraps: bounds.left + bounds.width / 2 < frame.right && offset > 0,
    })
  }

  useLayoutEffect(() => {
    if (viewportRef.current) viewportRef.current.scrollLeft = pause?.offset ?? 0
  }, [pause])

  const action = paused
    ? 'Resume certification scrolling'
    : 'Pause certification scrolling'
  const ActionIcon = paused ? FaPlay : FaPause

  useLayoutEffect(() => {
    const viewport = viewportRef.current
    const track = trackRef.current
    const originalSet = track?.querySelector<HTMLElement>(
      '.hero-cert-marquee__set:not([data-clone="true"])'
    )
    if (!viewport || !track || !originalSet) return

    const syncEntryTiming = () => {
      const entryDistance = viewport.clientWidth
      const setWidth = originalSet.getBoundingClientRect().width
      if (entryDistance <= 0 || setWidth <= 0) return

      const entryDuration = MARQUEE_LOOP_DURATION_MS * (entryDistance / setWidth)
      track.style.setProperty(
        '--hero-cert-marquee-entry-distance',
        `${String(entryDistance)}px`
      )
      track.style.setProperty(
        '--hero-cert-marquee-entry-duration',
        `${String(entryDuration)}ms`
      )
    }

    syncEntryTiming()
    const observer = new ResizeObserver(syncEntryTiming)
    observer.observe(viewport)
    observer.observe(originalSet)
    return () => {
      observer.disconnect()
    }
  }, [certifications])

  return (
    <section aria-labelledby="hero-certifications-heading" className="mt-8 w-full">
      <div className="mb-3 flex items-center gap-2 text-accent-800 dark:text-accent-300">
        <h2
          className="text-xs font-semibold uppercase tracking-[0.24em]"
          id="hero-certifications-heading"
        >
          {heading}
        </h2>
        <button
          aria-label={action}
          className="-m-2 inline-flex shrink-0 cursor-pointer p-2 text-xs hover:text-accent-600 focus-visible:outline-2 focus-visible:outline-offset-[-4px] motion-reduce:hidden dark:hover:text-accent-100"
          onClick={togglePause}
          title={action}
          type="button"
        >
          <ActionIcon aria-hidden="true" />
        </button>
      </div>
      <div className="glass-panel hero-cert-marquee">
        <div
          className="hero-cert-marquee__viewport"
          onBlur={paused ? undefined : resetScrollOnBlur}
          onFocus={revealFocusedBadge}
          ref={viewportRef}
        >
          <div
            className="hero-cert-marquee__track"
            ref={trackRef}
            data-paused={paused || undefined}
            data-wraps={pause?.wraps || undefined}
          >
            <CertificationList certifications={certifications} />
            <CertificationList certifications={certifications} isClone />
          </div>
        </div>
      </div>
    </section>
  )
}
