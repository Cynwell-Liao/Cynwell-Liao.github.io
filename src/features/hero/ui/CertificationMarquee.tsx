import { useLayoutEffect, useRef, useState } from 'react'
import { FaPause, FaPlay } from 'react-icons/fa'

import { usePointerFeedback } from '@shared/lib/pointer/usePointerFeedback'
import type { CertificationItem } from '@shared/types/portfolio.types'

import type { FocusEvent, HTMLAttributes } from 'react'

interface CertificationMarqueeProps {
  certifications: readonly CertificationItem[]
  heading: string
}

const FOCUS_RING_PADDING_PX = 8
const MARQUEE_LOOP_DURATION_MS = 24_000
const DRAG_THRESHOLD_PX = 5

function useMouseDrag(): HTMLAttributes<HTMLDivElement> {
  const drag = useRef<{ x: number; moved: boolean } | null>(null)

  return {
    onPointerDown(event) {
      drag.current = null
      if (
        event.pointerType !== 'mouse' ||
        event.button !== 0 ||
        !(event.target instanceof Element)
      ) {
        return
      }
      // Capture on the pressed element so ordinary clicks still reach the link.
      event.target.setPointerCapture(event.pointerId)
      drag.current = { x: event.clientX, moved: false }
    },
    onDragStart(event) {
      if (drag.current) event.preventDefault()
    },
    onPointerMove(event) {
      const active = drag.current
      if (!active || event.pointerType !== 'mouse' || event.buttons !== 1) return
      const delta = active.x - event.clientX
      if (!active.moved && Math.abs(delta) < DRAG_THRESHOLD_PX) return
      active.moved = true
      active.x = event.clientX
      // Apply deltas so crossing a loop boundary keeps the pointer aligned.
      event.currentTarget.scrollLeft += delta
    },
    onPointerCancel() {
      drag.current = null
    },
    onClickCapture(event) {
      if (drag.current?.moved && event.detail > 0) event.preventDefault()
      drag.current = null
    },
  }
}

function getSetWidth(track: HTMLElement) {
  return track.getBoundingClientRect().width / track.childElementCount
}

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
  const [imageState, setImageState] = useState<'loading' | 'loaded' | 'error'>(
    'loading'
  )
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
      {imageState !== 'loaded' && (
        <span className="flex h-[100px] w-[100px] items-center justify-center p-1 text-center text-xs leading-tight font-medium wrap-anywhere text-slate-700 dark:text-slate-200">
          {certification.imageAlt}
        </span>
      )}
      {imageState !== 'error' && (
        <img
          alt={isClone ? '' : certification.imageAlt}
          className="hero-cert-marquee__badge-image"
          data-loading={imageState === 'loading' || undefined}
          decoding="async"
          fetchPriority={fetchPriority}
          height={certification.imageHeight ?? 100}
          loading="eager"
          onError={() => {
            setImageState('error')
          }}
          onLoad={() => {
            setImageState('loaded')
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
  const [pauseOffset, setPauseOffset] = useState<number | null>(null)
  const paused = pauseOffset !== null
  const mouseDrag = useMouseDrag()
  const initialScroll = useRef<number | null>(null)

  function togglePause() {
    const track = trackRef.current
    const viewport = viewportRef.current
    if (!track || !viewport) return
    if (!paused) {
      const origin = viewport.getBoundingClientRect().left + track.offsetLeft
      setPauseOffset(origin - track.getBoundingClientRect().left)
      return
    }

    if (viewport.scrollLeft !== initialScroll.current) {
      // All three copies share the same loop phase. Seek past the desktop
      // entry animation before CSS resumes playback on the two-copy track.
      const width = getSetWidth(track)
      const progress = (viewport.scrollLeft % width) / width
      const animations = track.getAnimations()
      const entry = Math.max(
        0,
        ...animations.map((animation) => animation.effect?.getTiming().delay ?? 0)
      )
      for (const animation of animations) {
        animation.currentTime = entry + progress * MARQUEE_LOOP_DURATION_MS
      }
    }
    setPauseOffset(null)
  }

  useLayoutEffect(() => {
    const viewport = viewportRef.current
    const track = trackRef.current
    if (!viewport || !track) return
    // The middle set is the accessible original. Keep the animation timeline
    // frozen while native scrolling moves independently across its two copies.
    if (pauseOffset === null) {
      viewport.scrollLeft = 0
      return
    }
    const target = getSetWidth(track) + pauseOffset
    viewport.scrollLeft = target
    initialScroll.current = viewport.scrollLeft
    // Native scrolling rounds to device pixels and clamps at the start of entry.
    track.style.translate = String(viewport.scrollLeft - target) + 'px'
    track.toggleAttribute('data-entering', pauseOffset < 0)
    return () => {
      track.style.removeProperty('translate')
      track.removeAttribute('data-entering')
    }
  }, [pauseOffset])

  function loopScroll() {
    const viewport = viewportRef.current
    const track = trackRef.current
    if (!viewport || !track || viewport.scrollLeft === initialScroll.current) return
    if (initialScroll.current !== null) {
      initialScroll.current = null
      track.removeAttribute('data-entering')
      track.style.removeProperty('translate')
    }
    const width = getSetWidth(track)
    const left = viewport.scrollLeft
    // Recenter by a whole set before the viewport reaches either end.
    const buffer = width / 4
    if (left < buffer) viewport.scrollLeft += width
    else if (left > viewport.scrollWidth - viewport.clientWidth - buffer)
      viewport.scrollLeft -= width
  }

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
          {...(paused ? mouseDrag : {})}
          className="hero-cert-marquee__viewport"
          onBlur={paused ? undefined : resetScrollOnBlur}
          onFocus={revealFocusedBadge}
          onScroll={paused ? loopScroll : undefined}
          ref={viewportRef}
        >
          <div
            className="hero-cert-marquee__track"
            ref={trackRef}
            data-paused={paused || undefined}
          >
            {paused && <CertificationList certifications={certifications} isClone />}
            <CertificationList certifications={certifications} />
            <CertificationList certifications={certifications} isClone />
          </div>
        </div>
      </div>
    </section>
  )
}
