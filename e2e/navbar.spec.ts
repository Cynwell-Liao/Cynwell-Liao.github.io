import { profile } from './content'
import { expect, moveFocus, test } from './fixtures'

import type { Locator } from '@playwright/test'

const expectNoSelection = async (navigation: Locator) => {
  await expect(navigation.locator('[aria-current]')).toHaveCount(0)
  await expect
    .poll(() =>
      navigation
        .getByTestId('navbar-indicator')
        .evaluateAll((indicators) =>
          indicators.some((indicator) => getComputedStyle(indicator).opacity !== '0')
        )
    )
    .toBe(false)
}

const expectIndicatorToMatch = async (navigation: Locator, href: string) => {
  const activeLink = navigation.locator(`a[href="${href}"]`)
  const indicator = navigation.getByTestId('navbar-indicator')

  await expect(activeLink).toHaveAttribute('aria-current', 'location')
  await expect(navigation.locator('[aria-current="location"]')).toHaveCount(1)
  await expect(indicator).toBeVisible()
  await expect(indicator).toHaveCSS('opacity', '1')
  await expect
    .poll(async () => {
      const [linkBounds, indicatorBounds] = await Promise.all([
        activeLink.boundingBox(),
        indicator.boundingBox(),
      ])
      if (!linkBounds || !indicatorBounds) return Number.POSITIVE_INFINITY

      return Math.max(
        Math.abs(linkBounds.x - indicatorBounds.x),
        Math.abs(linkBounds.y - indicatorBounds.y),
        Math.abs(linkBounds.width - indicatorBounds.width),
        Math.abs(linkBounds.height - indicatorBounds.height)
      )
    })
    .toBeLessThan(2)
}

test('one pill follows the selected section and clears at home @desktop', async ({
  page,
}) => {
  await page.goto('/')
  const navigation = page.getByRole('navigation', { name: 'Primary navigation' })

  await expectNoSelection(navigation)

  for (const { href } of profile.navLinks) {
    await navigation.locator(`a[href="${href}"]`).click()
    await expectIndicatorToMatch(navigation, href)
  }

  await page.getByRole('link', { name: /home$/u }).click()
  await expectNoSelection(navigation)
})

test('returning home resets the next pill position while direct section changes still slide @desktop', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  await page.evaluate(async () => {
    await document.fonts.ready
  })
  const navigation = page.getByRole('navigation', { name: 'Primary navigation' })

  await navigation.locator('a[href="#education"]').click()
  await expectIndicatorToMatch(navigation, '#education')
  await page.getByRole('link', { name: /home$/u }).click()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
  await expectNoSelection(navigation)

  const sampleTransition = (href: string) =>
    navigation.evaluate(async (element, destinationHref) => {
      const destination = element.querySelector<HTMLAnchorElement>(
        `a[href="${destinationHref}"]`
      )
      if (!destination) throw new Error('Destination link is missing')
      const previousIndicator = element.querySelector(
        '[data-testid="navbar-indicator"]'
      )
      const initialDistance = previousIndicator
        ? Math.abs(
            previousIndicator.getBoundingClientRect().left -
              destination.getBoundingClientRect().left
          )
        : 0
      destination.click()

      const visibleFrames: { leftError: number; widthError: number }[] = []
      for (let frame = 0; frame < 24; frame += 1) {
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
        const indicator = element.querySelector('[data-testid="navbar-indicator"]')
        if (!indicator || Number(getComputedStyle(indicator).opacity) === 0) continue
        const current = indicator.getBoundingClientRect()
        const target = destination.getBoundingClientRect()
        visibleFrames.push({
          leftError: Math.abs(current.left - target.left),
          widthError: Math.abs(current.width - target.width),
        })
      }
      return { initialDistance, visibleFrames }
    }, href)

  const freshSelection = await sampleTransition('#about')
  expect(freshSelection.visibleFrames.length).toBeGreaterThan(0)
  for (const frame of freshSelection.visibleFrames) {
    expect(frame.leftError).toBeLessThan(2)
    expect(frame.widthError).toBeLessThan(2)
  }
  await expectIndicatorToMatch(navigation, '#about')

  const directSwitch = await sampleTransition('#projects')
  expect(
    directSwitch.visibleFrames.some(
      ({ leftError }) => leftError > 2 && leftError < directSwitch.initialDistance - 2
    )
  ).toBe(true)
  await expectIndicatorToMatch(navigation, '#projects')
})

test('the logo clears the pill immediately and an interrupted return starts a fresh selection @desktop', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  await page.evaluate(async () => {
    await document.fonts.ready
  })
  const navigation = page.getByRole('navigation', { name: 'Primary navigation' })
  await page.locator('#education').evaluate((section) => {
    section.scrollIntoView({ behavior: 'instant', block: 'start' })
  })
  await expectIndicatorToMatch(navigation, '#education')
  await expect(page.locator('#education')).toBeInViewport()

  // WebKit can finish a native jump before the first animation frame. Let the
  // app handle the click, then hold the default scroll to test an interruption.
  // The preceding test covers the complete native trip home.
  await page.evaluate(() => {
    window.addEventListener('click', (event) => event.preventDefault(), { once: true })
  })
  await page.getByRole('link', { name: /home$/u }).click()
  await expect(navigation.locator('[aria-current]')).toHaveCount(0)
  await expect(navigation.getByTestId('navbar-indicator')).toHaveCount(0)
  await expect(page.locator('#education')).toBeInViewport()

  const alignmentErrors = await navigation.evaluate(async (element) => {
    const next = element.querySelector<HTMLAnchorElement>('a[href="#tech-stack"]')
    if (!next) throw new Error('Tech stack link is missing')
    next.click()
    const alignmentErrors: number[] = []
    for (let frame = 0; frame < 24; frame += 1) {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
      const indicator = element.querySelector('[data-testid="navbar-indicator"]')
      if (!indicator) continue
      const actual = indicator.getBoundingClientRect()
      const target = next.getBoundingClientRect()
      alignmentErrors.push(
        Math.max(
          Math.abs(actual.left - target.left),
          Math.abs(actual.width - target.width)
        )
      )
    }
    return alignmentErrors
  })

  expect(alignmentErrors.length).toBeGreaterThan(0)
  expect(Math.max(...alignmentErrors)).toBeLessThan(2)
  await expectIndicatorToMatch(navigation, '#tech-stack')
})

test('selection follows deep links, history, and scrolling independently of the hash @desktop', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#projects')
  const navigation = page.getByRole('navigation', { name: 'Primary navigation' })

  await expectIndicatorToMatch(navigation, '#projects')
  await navigation.locator('a[href="#about"]').click()
  await expectIndicatorToMatch(navigation, '#about')
  await page.goBack()
  await expect(page).toHaveURL(/#projects$/u)
  await expectIndicatorToMatch(navigation, '#projects')

  await page.locator('#tech-stack').evaluate((section) => {
    section.scrollIntoView({ behavior: 'instant', block: 'start' })
  })
  await expectIndicatorToMatch(navigation, '#tech-stack')
  await expect(page).toHaveURL(/#projects$/u)

  await page.locator('#home').evaluate((section) => {
    section.scrollIntoView({ behavior: 'instant', block: 'start' })
  })
  await expectNoSelection(navigation)
})

test('section links keep their keyboard order and activate with Enter @desktop', async ({
  browserName,
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const navigation = page.getByRole('navigation', { name: 'Primary navigation' })
  const [first] = profile.navLinks
  const last = profile.navLinks[profile.navLinks.length - 1]
  if (!first || !last) throw new Error('Expected navigation links')
  await navigation.getByRole('link', { name: first.label, exact: true }).focus()

  for (const { label } of profile.navLinks.slice(1)) {
    const link = navigation.getByRole('link', { name: label, exact: true })
    await moveFocus(page, link, browserName)
    await expect(link).toBeFocused()
  }

  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(new RegExp(last.href + '$', 'u'))
  await expectIndicatorToMatch(navigation, last.href)
  await expect(page.locator(last.href)).toBeInViewport()
})

test('reduced motion places the indicator without sliding between sections @desktop', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#about')
  await page.evaluate(async () => {
    await document.fonts.ready
  })
  const navigation = page.getByRole('navigation', { name: 'Primary navigation' })
  await expectIndicatorToMatch(navigation, '#about')

  const alignmentErrors = await navigation.evaluate(async (element) => {
    const nextLink = element.querySelector<HTMLAnchorElement>('a[href="#education"]')
    if (!nextLink) throw new Error('Education link is missing')
    nextLink.click()

    // Allow React and Motion to commit the new target before observing frames.
    for (let frame = 0; frame < 2; frame += 1) {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    }

    const errors: number[] = []
    for (let frame = 0; frame < 6; frame += 1) {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
      const indicator = element.querySelector('[data-testid="navbar-indicator"]')
      if (!indicator) throw new Error('Selected section indicator is missing')
      const target = nextLink.getBoundingClientRect()
      const current = indicator.getBoundingClientRect()
      errors.push(Math.abs(target.left - current.left))
    }
    return errors
  })

  expect(Math.max(...alignmentErrors)).toBeLessThan(2)
  await expectIndicatorToMatch(navigation, '#education')
})

for (const theme of ['light', 'dark'] as const) {
  test(`${theme} navigation stays transparent while the selected pill remains visible after scrolling @desktop`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
    await page.goto('/')
    await page.evaluate(async () => {
      await document.fonts.ready
    })

    const navigation = page.getByRole('navigation', { name: 'Primary navigation' })
    const transparentBackground = 'rgba(0, 0, 0, 0)'
    const getSize = () =>
      navigation.evaluate((element) => {
        const bounds = element.getBoundingClientRect()
        return { width: bounds.width, height: bounds.height }
      })

    await expect(navigation).toBeVisible()
    await expect(navigation).toHaveCSS('background-color', transparentBackground)
    await expect(navigation).toHaveCSS('backdrop-filter', 'none')
    const home = page.getByRole('link', { name: /home$/u })
    const homeLeft = () => home.evaluate((link) => link.getBoundingClientRect().left)
    const initialLeft = await homeLeft()
    const initialSize = await getSize()
    expect(initialSize.height).toBe(44)

    for (const scrollY of [50, 51]) {
      await page.evaluate(async (top) => {
        window.scrollTo({ top, behavior: 'instant' })
        for (let frame = 0; frame < 2; frame += 1) {
          await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
        }
      }, scrollY)
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(scrollY)
      await expect(navigation).toHaveCSS('background-color', transparentBackground)
      await expect(navigation).toHaveCSS('backdrop-filter', 'none')
      if (scrollY === 50) expect(await homeLeft()).toBeCloseTo(initialLeft, 0)
      else await expect.poll(homeLeft).toBeGreaterThan(initialLeft + 1)
      expect(await getSize()).toEqual(initialSize)
    }

    await navigation.locator('a[href="#projects"]').click()
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(50)
    await expectIndicatorToMatch(navigation, '#projects')
    await expect(navigation).toHaveCSS('background-color', transparentBackground)
    await expect(navigation).toHaveCSS('backdrop-filter', 'none')
    expect(await getSize()).toEqual(initialSize)

    await page.getByRole('link', { name: /home$/u }).click()
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
    await expect(navigation).toHaveCSS('background-color', transparentBackground)
    await expect(navigation).toHaveCSS('backdrop-filter', 'none')
    await expectNoSelection(navigation)
    await expect.poll(homeLeft).toBeCloseTo(initialLeft, 0)
    expect(await getSize()).toEqual(initialSize)
  })
}

const headerViewports = [
  {
    name: 'narrow mobile',
    width: 320,
    height: 844,
    tag: '@mobile',
    platterHeight: 66,
    navigationHeight: 0,
    themeHeight: 40,
    outerInsets: [21, 15, 15, 21, 13, 13],
  },
  {
    name: 'tablet',
    width: 768,
    height: 1024,
    tag: '@desktop',
    platterHeight: 70,
    navigationHeight: 44,
    themeHeight: 40,
    outerInsets: [25, 17, 17, 25, 15, 15],
  },
  {
    name: 'desktop',
    width: 1280,
    height: 900,
    tag: '@desktop',
    platterHeight: 70,
    navigationHeight: 44,
    themeHeight: 40,
    outerInsets: [25, 17, 17, 25, 15, 15],
  },
] as const

for (const viewport of headerViewports) {
  test(`the complete header keeps its roomier platter on ${viewport.name} before and after scrolling ${viewport.tag}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')

    const navigation = page.getByRole('navigation', {
      name: 'Primary navigation',
      includeHidden: true,
    })
    if (viewport.tag === '@desktop') await expect(navigation).toBeVisible()
    else await expect(navigation).toBeHidden()

    for (const scrolled of [false, true]) {
      if (scrolled) {
        await page.locator('#projects').evaluate((section) => {
          section.scrollIntoView({ behavior: 'instant', block: 'start' })
        })
        await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(50)
        if (viewport.tag === '@desktop') {
          await expectIndicatorToMatch(navigation, '#projects')
        }
      }

      const bounds = await page.locator('header').evaluate((header) => {
        const brand = header.querySelector('a[href="#home"]')
        const platter = brand?.parentElement
        const navigation = header.querySelector('nav')
        const theme = header.querySelector('button[aria-label^="Switch to"]')
        const controls = theme?.parentElement
        if (!brand || !platter || !navigation || !theme || !controls) {
          throw new Error('Header platter, brand, navigation, or controls are missing')
        }
        const platterBounds = platter.getBoundingClientRect()
        const brandBounds = brand.getBoundingClientRect()
        const themeBounds = theme.getBoundingClientRect()
        const navigationBounds = navigation.getBoundingClientRect()
        return {
          platterHeight: platterBounds.height,
          platterLeft: platterBounds.left,
          platterRight: platterBounds.right,
          brandHeight: brandBounds.height,
          themeHeight: themeBounds.height,
          outerInsets: [
            brandBounds.left - platterBounds.left,
            brandBounds.top - platterBounds.top,
            platterBounds.bottom - brandBounds.bottom,
            platterBounds.right - themeBounds.right,
            themeBounds.top - platterBounds.top,
            platterBounds.bottom - themeBounds.bottom,
          ],
          brandRight: brandBounds.right,
          navigationLeft: navigationBounds.left,
          navigationRight: navigationBounds.right,
          navigationHeight: navigationBounds.height,
          controlsLeft: controls.getBoundingClientRect().left,
          pageWidth: document.documentElement.scrollWidth,
        }
      })

      expect(bounds.platterHeight).toBeCloseTo(viewport.platterHeight, 1)
      expect(bounds.brandHeight).toBeCloseTo(36, 1)
      expect(bounds.themeHeight).toBeCloseTo(viewport.themeHeight, 1)
      bounds.outerInsets.forEach((inset, index) => {
        const expectedInset = viewport.outerInsets[index]
        if (expectedInset === undefined) throw new Error('Missing expected inset')
        expect(inset).toBeCloseTo(expectedInset, 1)
      })
      expect(bounds.brandRight).toBeLessThanOrEqual(bounds.controlsLeft)
      expect(bounds.platterLeft).toBeGreaterThanOrEqual(0)
      expect(bounds.platterRight).toBeLessThanOrEqual(viewport.width)
      expect(bounds.pageWidth).toBeLessThanOrEqual(viewport.width)

      if (viewport.tag === '@desktop') {
        expect(bounds.navigationHeight).toBeCloseTo(viewport.navigationHeight, 1)
        expect(bounds.brandRight).toBeLessThanOrEqual(bounds.navigationLeft)
        expect(bounds.navigationRight).toBeLessThanOrEqual(bounds.controlsLeft)
      }
    }
  })
}
