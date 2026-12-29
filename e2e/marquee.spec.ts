import { profile } from './content'
import { expect, moveFocus, test } from './fixtures'

import type { Locator, Page } from '@playwright/test'

const viewports = [
  { width: 320, height: 844, tag: '@mobile' },
  { width: 390, height: 844, tag: '@mobile' },
  { width: 768, height: 1024, tag: '@desktop' },
  { width: 1280, height: 900, tag: '@desktop' },
] as const

function marqueeElements(page: Page) {
  const region = page.getByRole('region', { name: profile.hero.certificationsHeading })
  return {
    originals: region.getByRole('list'),
    badges: region.getByRole('link'),
    pauseButton: region.getByRole('button', { name: 'Pause certification scrolling' }),
    // The scrolling layers and decorative copies have no accessible roles.
    marquee: region.locator('.hero-cert-marquee'),
    fade: region.locator('.hero-cert-marquee__fade'),
    viewport: region.locator('.hero-cert-marquee__viewport'),
    track: region.locator('.hero-cert-marquee__track'),
    clones: region.locator('ul[aria-hidden="true"]'),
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
        const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
        const clearEdge = Math.min(2.5 * rem, window.innerWidth * 0.06) + ringSpace

        return {
          keyboardFocus: element.matches(':focus-visible'),
          insideMarquee:
            badgeBounds.left - viewportBounds.left >= clearEdge &&
            viewportBounds.right - badgeBounds.right >= clearEdge &&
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
    for (const animation of animations) animation.currentTime = elapsed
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
  const width = () => badge.evaluate((element) => element.getBoundingClientRect().width)
  const restingWidth = await width()

  await badge.evaluate((element) => {
    element.dispatchEvent(
      new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' })
    )
  })
  await expect.poll(width).toBeGreaterThan(restingWidth)

  await badge.evaluate((element) => {
    element.dispatchEvent(
      new PointerEvent('pointerout', { bubbles: true, pointerType: 'mouse' })
    )
  })
  await expect.poll(width).toBeCloseTo(restingWidth)
})

for (const phase of ['midway', 'wrap', 'untouched'] as const) {
  test(
    'certifications resume at the last visible position — ' + phase,
    async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      await page.goto('/')
      const { viewport, track, badges, pauseButton } = marqueeElements(page)
      await pauseButton.scrollIntoViewIfNeeded()
      // Freeze elapsed time for pixel comparisons. Only the buttons change play state.
      await track.evaluate((element, phase) => {
        const animations = element.getAnimations()
        const time = phase === 'wrap' ? 22_000 : 12_000
        for (const animation of animations) {
          animation.playbackRate = 0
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
        for (const animation of element.getAnimations()) animation.playbackRate = 1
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
  const { track, badges, pauseButton, fade } = marqueeElements(page)
  const mask = await fade.evaluate((element) => getComputedStyle(element).maskImage)
  expect(mask).toContain('linear-gradient')
  const badge = badges.first()
  const resume = page.getByRole('button', { name: 'Resume certification scrolling' })
  await seekContinuousScroll(track)
  await pauseButton.click()
  const pausedTime = await track.evaluate(async (element) => {
    const [animation] = element.getAnimations()
    if (!animation) throw new Error('Missing certification animation')
    await animation.ready
    return animation.currentTime
  })

  await resume.focus()
  await moveFocus(page, badge, browserName)
  await expectFocusedBadgeVisible(badge)
  await expect(fade).toHaveCSS('mask-image', mask)
  const focusedPosition = await badgePosition(badge)
  await moveFocus(page, resume, browserName, 'backward')
  await expect(resume).toBeFocused()
  expect(await badgePosition(badge)).toBeCloseTo(focusedPosition)
  // The paused layout overrides transforms, so position alone can hide a ticking clock.
  expect(
    await track.evaluate((element) => element.getAnimations()[0]?.currentTime)
  ).toBe(pausedTime)

  await page.keyboard.press('Enter')
  await expectMovingLeft(badge, focusedPosition)
  await expect(fade).toHaveCSS('mask-image', mask)
})

test('desktop starts with badges filling the row from the left @desktop', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  const { viewport, track, badges } = marqueeElements(page)
  await track.evaluate((element) => {
    for (const animation of element.getAnimations()) {
      animation.pause()
      animation.currentTime = 0
    }
  })
  const row = await viewport.boundingBox()
  if (!row) throw new Error('Missing certification viewport')
  const first = await badgePosition(badges.first())
  const last = await badgePosition(badges.last())
  expect(first).toBeGreaterThan(row.x)
  expect(first).toBeLessThan(row.x + row.width * 0.15)
  expect(last).toBeGreaterThan(row.x + row.width * 0.85)
  expect(last).toBeLessThan(row.x + row.width)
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

test('paused badges remain painted before the first swipe @mobile', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  // The shared fixture uses transparent images. Give the badges a distinct color
  // so a blank composited layer fails even when the links still have bounds.
  await page.route(/^https:/u, async (route) => {
    if (route.request().resourceType() !== 'image') return route.fallback()
    await route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="lime"/></svg>',
    })
  })
  await page.goto('/')
  const { viewport, track, pauseButton, badges } = marqueeElements(page)
  await expect(badges.first().getByRole('img')).toHaveCSS('opacity', '1')
  await expectMovingLeft(badges.first())
  await pauseButton.tap()
  await expect(track).toHaveCSS('transform', 'none')
  await expect(track).toHaveCSS('translate', 'none')
  const box = await viewport.boundingBox()
  if (!box) throw new Error('Missing certification viewport')
  const strip = await page.screenshot({
    clip: { ...box, y: Math.floor(box.y + box.height / 2), height: 1 },
    scale: 'css',
  })
  const painted = await page.evaluate(async (bytes) => {
    const image = await createImageBitmap(
      new Blob([new Uint8Array(bytes)], { type: 'image/png' })
    )
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = 1
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Cannot inspect badge pixels')
    context.drawImage(image, 0, 0)
    image.close()
    const pixels = context.getImageData(0, 0, canvas.width, 1).data
    let green = 0
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i] === 0 && pixels[i + 1] === 255 && pixels[i + 2] === 0) green++
    }
    return green / canvas.width
  }, Array.from(strip))
  expect(painted).toBeGreaterThan(0.5)
})

test('touch-tablet scrolling keeps the edge fade outside the scrolling layer @mobile', async ({
  page,
}) => {
  await page.setViewportSize({ width: 834, height: 1194 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')

  const { viewport, badges, fade } = marqueeElements(page)
  await expect(fade).toHaveCSS('mask-image', /linear-gradient/)
  await expect(viewport).toHaveCSS('mask-image', 'none')
  await expectMovingLeft(badges.first())
})

for (const size of viewports) {
  test(`certification keyboard traversal reveals every badge after animation at ${String(size.width)}px ${size.tag}`, async ({
    browserName,
    page,
  }) => {
    await page.setViewportSize({ width: size.width, height: size.height })
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.goto('/')

    const { marquee, track, badges, pauseButton } = marqueeElements(page)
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
    const resume = page.getByRole('button', { name: 'Resume certification scrolling' })
    await expect(resume).toBeFocused()
    for (let index = 0; index < count; index += 1) {
      const badge = badges.nth(index)
      await moveFocus(page, badge, browserName)
      await expectFocusedBadgeVisible(badge)
      await expect(track).toHaveCSS('animation-play-state', 'paused')
      expect(await marquee.evaluate((element) => element.clientHeight)).toBe(
        normalHeight
      )
    }

    await page.keyboard.press('Tab')
    await expect(badges.last()).not.toBeFocused()
    await expect(track).toHaveCSS('animation-play-state', 'paused')

    for (let index = count - 1; index >= 0; index -= 1) {
      const badge = badges.nth(index)
      await moveFocus(page, badge, browserName, 'backward')
      await expectFocusedBadgeVisible(badge)
      expect(await marquee.evaluate((element) => element.clientHeight)).toBe(
        normalHeight
      )
    }
    await moveFocus(page, resume, browserName, 'backward')
    await expect(resume).toBeFocused()
    await expect(track).toHaveCSS('animation-play-state', 'paused')
    await page.keyboard.press('Enter')
    // The first badge can wrap to the right immediately after resuming.
    await expect(track).toHaveCSS('animation-play-state', 'running')
    const elapsed = () =>
      track.evaluate((element) => Number(element.getAnimations()[0]?.currentTime))
    const start = await elapsed()
    await expect.poll(elapsed).toBeGreaterThan(start)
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
    await expect(marqueeElements(page).fade).toHaveCSS('mask-image', /linear-gradient/)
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

test('certifications pause temporarily on mouse hover @desktop', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')

  const { marquee, viewport, clones, badges, track } = marqueeElements(page)
  await expectMovingLeft(badges.first())
  await marquee.hover()
  await expect(track).toHaveCSS('animation-play-state', 'paused')
  await page.mouse.move(0, 0)
  await expectMovingLeft(badges.first())
  await expect(viewport).toHaveCSS('overflow-x', 'hidden')
  await expect(clones).toBeVisible()
})
