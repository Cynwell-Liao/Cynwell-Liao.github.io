import { expect, moveFocus, test } from './fixtures'

import type { Locator, Page } from '@playwright/test'

const viewports = [
  { width: 320, height: 844, tag: '@mobile' },
  { width: 390, height: 844, tag: '@mobile' },
  { width: 768, height: 1024, tag: '@desktop' },
  { width: 1280, height: 900, tag: '@desktop' },
] as const

function marqueeElements(page: Page) {
  return {
    marquee: page.locator('.hero-cert-marquee'),
    viewport: page.locator('.hero-cert-marquee__viewport'),
    track: page.locator('.hero-cert-marquee__track'),
    originals: page.locator('.hero-cert-marquee__set:not([data-clone="true"])'),
    clones: page.locator('.hero-cert-marquee__set[data-clone="true"]'),
    badges: page.locator(
      '.hero-cert-marquee__set:not([data-clone="true"]) .hero-cert-marquee__badge-link'
    ),
    pauseButton: page.getByRole('button', { name: 'Pause certification scrolling' }),
    themeToggle: page
      .getByRole('banner')
      .getByRole('button', { name: /Switch to (light|dark) mode/ }),
  }
}

async function expectFocusedBadgeVisible(badge: Locator) {
  await expect(badge).toBeFocused()
  await expect
    .poll(() =>
      badge.evaluate((element) => {
        const viewport = element.closest('.hero-cert-marquee__viewport')
        if (!viewport) throw new Error('Certification viewport is missing')
        const badgeBounds = element.getBoundingClientRect()
        const viewportBounds = viewport.getBoundingClientRect()
        // The two-pixel ring and its two-pixel offset must both remain visible.
        const ringSpace = 4 - 0.5

        return {
          keyboardFocus: element.matches(':focus-visible'),
          insideMarquee:
            badgeBounds.left - viewportBounds.left >= ringSpace &&
            viewportBounds.right - badgeBounds.right >= ringSpace &&
            badgeBounds.top - viewportBounds.top >= ringSpace &&
            viewportBounds.bottom - badgeBounds.bottom >= ringSpace,
          insideWindow:
            badgeBounds.left >= ringSpace &&
            badgeBounds.right <= window.innerWidth - ringSpace &&
            badgeBounds.top >= ringSpace &&
            badgeBounds.bottom <= window.innerHeight - ringSpace,
        }
      })
    )
    .toEqual({ keyboardFocus: true, insideMarquee: true, insideWindow: true })
}

async function expectScrollReset(viewport: Locator) {
  await expect.poll(() => viewport.evaluate((element) => element.scrollLeft)).toBe(0)
}

async function seekContinuousScroll(track: Locator, elapsedMs = 0) {
  await track.evaluate((element, elapsed) => {
    const animations = element.getAnimations()
    if (!animations.length) throw new Error('Expected an animated certification track')
    const start = Math.max(
      ...animations.map((animation) => animation.effect?.getTiming().delay ?? 0)
    )
    for (const animation of animations) animation.currentTime = start + elapsed
  }, elapsedMs)
}

function badgePosition(badge: Locator) {
  return badge.evaluate((element) => {
    const bounds = element.getBoundingClientRect()
    return bounds.left + bounds.width / 2
  })
}

async function expectMovingLeft(badge: Locator, from?: number) {
  const start = from ?? (await badgePosition(badge))
  await expect.poll(() => badgePosition(badge)).toBeLessThan(start - 1)
}

test('a mouse-like pointer zooms certifications when the device reports no hover @mobile', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const badge = marqueeElements(page).badges.first()

  await badge.evaluate((element) => {
    element.dispatchEvent(
      new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' })
    )
  })
  await expect(badge).toHaveAttribute('data-pointer-hover', 'true')
  await expect(badge).toHaveCSS('transform', 'matrix(1.05, 0, 0, 1.05, 0, 0)')

  await badge.evaluate((element) => {
    element.dispatchEvent(
      new PointerEvent('pointerout', { bubbles: true, pointerType: 'mouse' })
    )
  })
  await expect(badge).not.toHaveAttribute('data-pointer-hover')
  await expect(badge).toHaveCSS('transform', 'none')
})

for (const phase of ['entry', 'midway', 'wrap', 'untouched'] as const) {
  test(
    'certifications resume at the last visible position — ' +
      phase +
      (phase === 'entry' ? ' @desktop' : ''),
    async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      await page.goto('/')
      const { viewport, track, badges, pauseButton } = marqueeElements(page)
      await pauseButton.scrollIntoViewIfNeeded()
      // Hold the animation clock at the same frame across both clicks.
      await track.evaluate((element, phase) => {
        const animations = element.getAnimations()
        const entry = Math.max(
          ...animations.map((a) => a.effect?.getTiming().delay ?? 0)
        )
        const time =
          phase === 'entry' ? entry / 2 : entry + (phase === 'wrap' ? 22_000 : 12_000)
        for (const animation of animations) {
          animation.pause()
          animation.currentTime = time
        }
      }, phase)
      const badge = badges.first()
      const position = await badgePosition(badge)
      await pauseButton.click()
      await expect(viewport).toHaveCSS('overflow-x', 'auto')
      expect(Math.abs((await badgePosition(badge)) - position)).toBeLessThan(1)
      if (phase !== 'untouched') {
        await viewport.evaluate(
          (element, delta) => {
            element.scrollLeft += delta
          },
          phase === 'midway' ? -120 : 180
        )
        await expect
          .poll(async () => Math.abs((await badgePosition(badge)) - position))
          .toBeGreaterThan(50)
      }
      // At a loop boundary a different copy may occupy the same visible slot.
      const visibleBadge = await viewport.evaluate((element) => {
        const box = element.getBoundingClientRect()
        const center = box.left + box.width / 2
        const links = Array.from(element.querySelectorAll('a'))
        const link = links.find((item) => {
          const rect = item.getBoundingClientRect()
          return rect.left >= center - 100 && rect.right <= box.right
        })
        if (!link) throw new Error('Missing visible badge')
        return { href: link.href, left: link.getBoundingClientRect().left }
      })
      await page.getByRole('button', { name: 'Resume certification scrolling' }).click()
      await expectScrollReset(viewport)
      const displacement = await viewport.evaluate(
        (element, saved) =>
          Math.min(
            ...Array.from(element.querySelectorAll('a'))
              .filter((link) => link.href === saved.href)
              .map((link) => Math.abs(link.getBoundingClientRect().left - saved.left))
          ),
        visibleBadge
      )
      expect(displacement).toBeLessThan(1)
      const resumedPosition = await badgePosition(badge)
      await track.evaluate((element) => {
        for (const animation of element.getAnimations()) animation.play()
      })
      await expectMovingLeft(badge, resumedPosition)
    }
  )
}

test('dragging a paused badge scrolls without activating its link @desktop', async ({
  page,
  context,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  const { viewport, track, badges, pauseButton } = marqueeElements(page)
  await pauseButton.scrollIntoViewIfNeeded()
  await seekContinuousScroll(track)
  await pauseButton.click()
  const badge = badges.first()
  await badge.hover()
  const scrollLeft = () => viewport.evaluate((element) => element.scrollLeft)
  const start = await scrollLeft()
  const bounds = await badge.boundingBox()
  if (!bounds) throw new Error('Missing badge bounds')
  const href = await badge.getAttribute('href')
  if (!href) throw new Error('Missing credential URL')
  await context.route(href, (route) =>
    route.fulfill({ contentType: 'text/html', body: '<title>Credential</title>' })
  )
  await page.mouse.down()
  await page.mouse.move(
    bounds.x + bounds.width / 2 + 80,
    bounds.y + bounds.height / 2,
    { steps: 8 }
  )
  await page.mouse.up()
  await expect.poll(scrollLeft).toBeLessThan(start - 70)
  expect(context.pages()).toHaveLength(1)
  const opened = context.waitForEvent('page')
  await badge.click()
  const credential = await opened
  await expect(credential).toHaveURL(href)
  expect(context.pages()).toHaveLength(2)
  await credential.close()
})

test('paused certifications scroll across both ends without a gap', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  const { viewport, track, pauseButton, originals } = marqueeElements(page)
  await seekContinuousScroll(track, 12_000)
  await pauseButton.click()
  await expect(viewport).toHaveCSS('scrollbar-width', 'none')
  await expect(viewport).toHaveCSS('touch-action', 'auto')
  const width = await originals.evaluate(
    (element) => element.getBoundingClientRect().width
  )
  for (const end of ['start', 'end'] as const) {
    const edge = await viewport.evaluate((element, end) => {
      element.scrollLeft = end === 'start' ? 0 : element.scrollWidth
      return element.scrollLeft
    }, end)
    await expect
      .poll(() => viewport.evaluate((element) => element.scrollLeft))
      .toBeCloseTo(edge + (end === 'start' ? width : -width), 0)
  }
})

test('certification scrolling stays paused through keyboard navigation until resumed', async ({
  page,
  browserName,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  const { track, badges, pauseButton } = marqueeElements(page)
  const badge = badges.first()
  const resume = page.getByRole('button', { name: 'Resume certification scrolling' })
  await seekContinuousScroll(track)
  await pauseButton.click()
  await track.evaluate(async (element) => {
    await Promise.all(element.getAnimations().map((animation) => animation.ready))
  })

  await resume.focus()
  await moveFocus(page, badge, browserName)
  await expectFocusedBadgeVisible(badge)
  const focusedPosition = await badgePosition(badge)
  await moveFocus(page, resume, browserName, 'backward')
  await expect(resume).toBeFocused()
  expect(await badgePosition(badge)).toBeCloseTo(focusedPosition)

  await page.keyboard.press('Enter')
  await expectMovingLeft(badge, focusedPosition)
})

test('the first certification enters from the right before continuous scrolling @desktop', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')

  const { viewport, track, badges } = marqueeElements(page)
  const timing = await track.evaluate((element) => {
    const animations = element.getAnimations()
    for (const animation of animations) {
      animation.pause()
      animation.currentTime = 0
    }
    const entry = animations.find(
      (animation) =>
        animation instanceof CSSAnimation &&
        animation.animationName === 'hero-cert-marquee-enter'
    )
    const scroll = animations.find(
      (animation) =>
        animation instanceof CSSAnimation &&
        animation.animationName === 'hero-cert-marquee-scroll'
    )
    const viewport = element.parentElement
    const originalSet = element.querySelector(
      '.hero-cert-marquee__set:not([data-clone="true"])'
    )
    if (!entry || !scroll || !viewport || !originalSet) {
      throw new Error('Certification marquee animation is incomplete')
    }
    return {
      entryDuration: Number(entry.effect?.getTiming().duration),
      scrollDelay: scroll.effect?.getTiming().delay ?? 0,
      setWidth: originalSet.getBoundingClientRect().width,
      viewportWidth: viewport.clientWidth,
    }
  })
  expect(timing.entryDuration).toBeCloseTo(
    24_000 * (timing.viewportWidth / timing.setWidth),
    0
  )
  expect(timing.scrollDelay).toBeCloseTo(timing.entryDuration, 0)

  const initialPosition = await Promise.all(
    [badges.first(), viewport].map((locator) =>
      locator.evaluate((element) => {
        const bounds = element.getBoundingClientRect()
        return { left: bounds.left, right: bounds.right }
      })
    )
  )
  const [badgePosition, viewportPosition] = initialPosition
  if (!badgePosition || !viewportPosition) throw new Error('Missing marquee bounds')
  expect(badgePosition.left).toBeGreaterThanOrEqual(viewportPosition.right)

  await track.evaluate((element, entryDuration) => {
    for (const animation of element.getAnimations()) {
      animation.currentTime = entryDuration + 1
    }
  }, timing.entryDuration)
  await expect
    .poll(() =>
      badges.first().evaluate((element) => {
        const viewport = element.closest('.hero-cert-marquee__viewport')
        if (!viewport) throw new Error('Certification viewport is missing')
        const badgeBounds = element.getBoundingClientRect()
        const viewportBounds = viewport.getBoundingClientRect()
        return (
          badgeBounds.left >= viewportBounds.left &&
          badgeBounds.right <= viewportBounds.right
        )
      })
    )
    .toBe(true)
})

test('touch devices show moving credential names while badge images are pending @mobile', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  let releaseImages: (() => void) | undefined
  const pending = new Promise<void>((resolve) => {
    releaseImages = resolve
  })
  await page.route(/^https:/u, async (route) => {
    if (route.request().resourceType() === 'image') await pending
    await route.fallback()
  })
  const { badges } = marqueeElements(page)
  const first = badges.first()
  try {
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect(first).toBeInViewport()
    await expect(first).toHaveText(/\S/)
    await expectMovingLeft(first)
  } finally {
    releaseImages?.()
  }
  await expect(first.getByRole('img')).toHaveCSS('opacity', '1')
  await expectMovingLeft(first)
})

test('touch-tablet certification scrolling avoids the masked WebKit compositing path @mobile', async ({
  page,
}) => {
  await page.setViewportSize({ width: 834, height: 1194 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')

  const { viewport, track } = marqueeElements(page)
  await expect(viewport).toHaveCSS('mask-image', 'none')
  await expect(track).toHaveCSS('animation-name', 'hero-cert-marquee-scroll')
  await expect(track).toHaveCSS('animation-delay', '0s')
  await expect(track).toHaveCSS('will-change', 'auto')
})

for (const size of viewports) {
  test(`certification keyboard traversal reveals every badge after animation at ${String(size.width)}px ${size.tag}`, async ({
    browserName,
    page,
  }) => {
    await page.setViewportSize({ width: size.width, height: size.height })
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.goto('/')

    const { marquee, viewport, track, clones, badges, pauseButton } =
      marqueeElements(page)
    await expect(marquee).toBeVisible()
    const normalHeight = await marquee.evaluate((element) => element.clientHeight)
    const count = await badges.count()
    expect(count).toBeGreaterThan(0)
    await seekContinuousScroll(track, 20_000)
    await expect
      .poll(() =>
        badges.first().evaluate((element) => {
          const viewport = element.closest('.hero-cert-marquee__viewport')
          if (!viewport) throw new Error('Certification viewport is missing')
          return (
            element.getBoundingClientRect().right <
            viewport.getBoundingClientRect().left
          )
        })
      )
      .toBe(true)

    await pauseButton.focus()
    for (let index = 0; index < count; index += 1) {
      const badge = badges.nth(index)
      await moveFocus(page, badge, browserName)
      await expectFocusedBadgeVisible(badge)
      await expect(track).toHaveCSS('animation-name', 'none')
      await expect(clones).toBeHidden()
      expect(await marquee.evaluate((element) => element.clientHeight)).toBe(
        normalHeight
      )
    }

    const scroll = await viewport.evaluate((element) => ({
      overflows: element.scrollWidth > element.clientWidth,
      left: element.scrollLeft,
    }))
    if (scroll.overflows) expect(scroll.left).toBeGreaterThan(0)

    await page.keyboard.press('Tab')
    await expectScrollReset(viewport)
    await expect(track).toHaveCSS('animation-name', /hero-cert-marquee-scroll/)
    await expect(clones).toBeVisible()

    for (let index = count - 1; index >= 0; index -= 1) {
      const badge = badges.nth(index)
      await moveFocus(page, badge, browserName, 'backward')
      await expectFocusedBadgeVisible(badge)
      expect(await marquee.evaluate((element) => element.clientHeight)).toBe(
        normalHeight
      )
    }
    await moveFocus(page, pauseButton, browserName, 'backward')
    await expect(pauseButton).toBeFocused()
    await expectScrollReset(viewport)
    await expect(track).toHaveCSS('animation-name', /hero-cert-marquee-scroll/)
    await expect(clones).toBeVisible()
  })
}

for (const size of [viewports[1], viewports[3]]) {
  test(`reduced-motion certification badges retain wrapping and keyboard visibility at ${String(size.width)}px ${size.tag}`, async ({
    browserName,
    page,
  }) => {
    await page.setViewportSize({ width: size.width, height: size.height })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')

    const {
      marquee,
      viewport,
      track,
      originals,
      clones,
      badges,
      themeToggle,
      pauseButton,
    } = marqueeElements(page)
    await expect(marquee).toBeVisible()
    await expect(pauseButton).toBeHidden()
    await expect(track).toHaveCSS('animation-name', 'none')
    await expect(originals).toHaveCSS('flex-wrap', 'wrap')
    await expect(clones).toBeHidden()
    const normalHeight = await marquee.evaluate((element) => element.clientHeight)
    const count = await badges.count()
    expect(count).toBeGreaterThan(0)

    await themeToggle.focus()
    for (let index = 0; index < count; index += 1) {
      const badge = badges.nth(index)
      await moveFocus(page, badge, browserName)
      await expectFocusedBadgeVisible(badge)
    }
    for (let index = count - 2; index >= 0; index -= 1) {
      const badge = badges.nth(index)
      await moveFocus(page, badge, browserName, 'backward')
      await expectFocusedBadgeVisible(badge)
    }
    await moveFocus(page, themeToggle, browserName, 'backward')
    await expect(themeToggle).toBeFocused()
    await expectScrollReset(viewport)
    await expect(track).toHaveCSS('animation-name', 'none')
    await expect(originals).toHaveCSS('flex-wrap', 'wrap')
    await expect(clones).toBeHidden()
    expect(await marquee.evaluate((element) => element.clientHeight)).toBe(normalHeight)
  })
}

test('rapid reverse traversal cancels page scrolling away from the focused badge @desktop', async ({
  browserName,
  page,
}) => {
  test.slow()
  await page.setViewportSize({ width: 768, height: 1024 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  const { badges, pauseButton } = marqueeElements(page)
  await pauseButton.focus()
  await expect(badges.first()).toBeVisible()
  const count = await badges.count()
  for (let index = 0; index < count; index += 1) {
    const badge = badges.nth(index)
    await moveFocus(page, badge, browserName)
    await expectFocusedBadgeVisible(badge)
  }

  // Reverse at different stages of the browser's smooth focus scroll to the
  // next section, including before its first animation frame.
  for (const frames of [0, 1, 2, 4, 8]) {
    await page.keyboard.press('Tab')
    await expect(badges.last()).not.toBeFocused()
    await page.evaluate(async (count) => {
      for (let frame = 0; frame < count; frame += 1) {
        await new Promise(requestAnimationFrame)
      }
    }, frames)
    await moveFocus(page, badges.last(), browserName, 'backward')
    await expectFocusedBadgeVisible(badges.last())
    const remainsVisible = await badges.last().evaluate(async (element) => {
      for (let frame = 0; frame < 30; frame += 1) {
        await new Promise(requestAnimationFrame)
        const bounds = element.getBoundingClientRect()
        if (bounds.top < 4 || bounds.bottom > window.innerHeight - 4) return false
      }
      return true
    })
    expect(remainsVisible).toBe(true)
  }
})

test('pointer hover keeps the entry and continuous certification animations moving @desktop', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')

  const { marquee, viewport, track, clones, badges } = marqueeElements(page)
  await marquee.hover()
  await expectMovingLeft(badges.first())
  await seekContinuousScroll(track)
  await expectMovingLeft(badges.first())
  await expect(viewport).toHaveCSS('overflow-x', 'hidden')
  await expect(clones).toBeVisible()
})
