import { expect, test } from './fixtures'

import type { Page } from '@playwright/test'

async function firstSkill(page: Page) {
  const item = page.locator('#tech-stack').getByRole('listitem').first()
  const title = item.locator('.brand-title')
  const iconTile = item.locator('.tech-stack-tile')
  const brandColor = await iconTile.evaluate((tile) => getComputedStyle(tile).color)
  const restingColor = await title.evaluate((label) => getComputedStyle(label).color)
  expect(restingColor).not.toBe(brandColor)
  return { item, title, iconTile, brandColor, restingColor }
}

test('ambient backgrounds avoid blur filters and respect desktop motion preferences @desktop', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')

  const backgrounds = page.locator('.ambient-glow')
  await expect(backgrounds).toHaveCount(9)
  const paints = await backgrounds.evaluateAll((elements) =>
    elements.map((element) => {
      const style = getComputedStyle(element)
      const paint = getComputedStyle(element, '::before')
      return {
        decorative: Boolean(element.closest('[aria-hidden="true"]')),
        filter: style.filter,
        blend: style.mixBlendMode,
        paintFilter: paint.filter,
        gradient: paint.backgroundImage,
      }
    })
  )
  for (const paint of paints) {
    expect(paint.decorative).toBe(true)
    expect(paint.filter).toBe('none')
    expect(paint.paintFilter).toBe('none')
    expect(paint.blend).toBe('normal')
    expect(paint.gradient).toContain('radial-gradient(')
  }

  const ornaments = page.locator('.hero-orb')
  await expect(ornaments).toHaveCount(3)
  const movingOrnaments = () =>
    ornaments.evaluateAll(
      (elements) =>
        elements.filter((element) =>
          element.getAnimations().some((animation) => animation.playState === 'running')
        ).length
    )
  await expect.poll(movingOrnaments).toBe(3)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect.poll(movingOrnaments).toBe(0)
})

test('tech-stack hover highlights the icon and preserves the label color @desktop', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/')

  const { title, iconTile, restingColor } = await firstSkill(page)

  await title.hover()

  await expect(iconTile).toHaveCSS('border-color', 'rgb(255, 255, 255)')
  await expect(title).toHaveCSS('color', restingColor)
})

test('tech-stack items show temporary finger feedback on touch browsers @mobile', async ({
  page,
}) => {
  await page.goto('/')
  const { item, title, iconTile, brandColor, restingColor } = await firstSkill(page)
  await item.dispatchEvent('pointerdown', { isPrimary: true, pointerType: 'touch' })
  await expect(iconTile).toHaveCSS('border-color', brandColor)
  await expect(title).toHaveCSS('color', restingColor)

  await item.dispatchEvent('pointerup', { pointerType: 'touch' })
  await expect(iconTile).not.toHaveCSS('border-color', brandColor)
})

test('brand tiles keep color feedback without scaling under reduced motion @desktop', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' })
  await page.goto('/')

  const { title, iconTile, brandColor, restingColor } = await firstSkill(page)

  await title.hover()

  await expect(iconTile).toHaveCSS('border-color', brandColor)
  await expect(title).toHaveCSS('color', restingColor)
  await expect(iconTile).toHaveCSS('transform', 'none')
})

for (const colorScheme of ['light', 'dark'] as const) {
  test(`degrees and project summaries match skill labels and have no divider in ${colorScheme} mode`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await page.goto('/')

    const { title } = await firstSkill(page)
    const properties = [
      'font-family',
      'font-size',
      'font-weight',
      'line-height',
      'color',
      'letter-spacing',
    ]
    const styles = await title.evaluate((element, names) => {
      const style = getComputedStyle(element)
      return names.map((name) => [name, style.getPropertyValue(name)] as const)
    }, properties)

    for (const section of ['projects', 'education']) {
      const cards = page.locator(`#${section} article`)
      await expect(cards.first()).toBeVisible()
      for (const card of await cards.all()) {
        const description = card.getByRole('paragraph')
        for (const [name, value] of styles) {
          await expect(description).toHaveCSS(name, value)
        }
        await expect(description).toHaveCSS('border-bottom-width', '0px')
        await expect(card.getByRole('list')).toHaveCSS('border-top-width', '0px')
      }
    }
  })

  test(`project and education logos show brand borders only on heading hover in ${colorScheme} mode @desktop`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme })
    await page.goto('/')

    for (const section of ['projects', 'education']) {
      const card = page.locator(`#${section} article`).first()
      const heading = card.getByRole('heading', { level: 3 })
      const logo = card.locator('.brand-logo-tile')

      await heading.scrollIntoViewIfNeeded()
      await expect(card).toHaveCSS('opacity', '1')
      const { neutral, brand } = await logo.evaluate((tile) => {
        const probe = document.createElement('span')
        probe.style.borderColor = 'var(--color-slate-200) var(--brand-color, #e384b2)'
        tile.append(probe)
        const { borderTopColor: neutral, borderRightColor: brand } =
          getComputedStyle(probe)
        probe.remove()
        return { neutral, brand }
      })
      await expect(logo).toHaveCSS('border-color', neutral)
      await heading.hover()
      await expect(logo).toHaveCSS('border-color', brand)
      await expect(logo).toHaveCSS('transform', 'matrix(1.1, 0, 0, 1.1, 0, 0)')

      await card.getByRole('list').first().hover()
      await expect(card).toHaveAttribute('data-pointer-hover', 'true')
      await expect(logo).toHaveCSS('border-color', neutral)
      await expect(logo).toHaveCSS('transform', 'none')
    }
  })
}

test('hover visual surfaces show temporary finger feedback @mobile', async ({
  page,
}) => {
  await page.goto('/')

  for (const surface of [
    page.locator('.hero-cert-marquee__badge-link').first(),
    page.locator('#about .glass-panel'),
    page.locator('#tech-stack article').first(),
    page.locator('#projects article').first(),
    page.locator('#education article').first(),
  ]) {
    await surface.evaluate((element) => {
      element.dispatchEvent(
        new PointerEvent('pointerdown', {
          bubbles: true,
          isPrimary: true,
          pointerType: 'touch',
        })
      )
    })
    await expect(surface).toHaveAttribute('data-pointer-hover', 'true')

    await surface.evaluate((element) => {
      element.dispatchEvent(
        new PointerEvent('pointerup', { bubbles: true, pointerType: 'touch' })
      )
    })
    await expect(surface).not.toHaveAttribute('data-pointer-hover', 'true')
  }

  for (const card of [
    page.locator('#projects article').first(),
    page.locator('#education article').first(),
  ]) {
    const heading = card.getByRole('heading', { level: 3 })
    const logo = card.locator('.brand-logo-tile')
    await heading.dispatchEvent('pointerdown', {
      isPrimary: true,
      pointerType: 'touch',
    })
    await expect(logo).toHaveCSS('transform', 'matrix(1.1, 0, 0, 1.1, 0, 0)')
    await heading.dispatchEvent('pointerup', { pointerType: 'touch' })
    await expect(logo).toHaveCSS('transform', 'none')
  }

  for (const card of [
    page.locator('#projects article').first(),
    page.locator('#education article').first(),
  ]) {
    const title = card.getByRole('heading', { level: 3 })
    const settledColor = () =>
      title.evaluate(async (element) => {
        await Promise.all(
          element.getAnimations().map((animation) => animation.finished)
        )
        return getComputedStyle(element).color
      })
    const restingColor = await settledColor()

    await title.tap()

    await expect(card).not.toHaveAttribute('data-pointer-hover', 'true')
    expect(await settledColor()).toBe(restingColor)
  }
})

for (const reducedMotion of ['reduce', 'no-preference'] as const) {
  test(`oversized project cards reveal on short screens with motion preference ${reducedMotion} @mobile`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 240 })
    await page.emulateMedia({ reducedMotion })
    await page.goto('/')
    const card = page.locator('#projects').getByRole('article').first()
    // Reduced motion must show the content even before the first intersection.
    await expect(card).not.toBeInViewport()
    const opacity = () =>
      card.evaluate((element) => Number(getComputedStyle(element).opacity))
    if (reducedMotion === 'reduce') await expect(card).toHaveCSS('opacity', '1')
    else await expect.poll(opacity).toBeCloseTo(0, 2)
    // Reproduce tall content independently of the current project descriptions.
    await card.evaluate((element) => {
      element.style.minHeight = '600vh'
      element.scrollIntoView({ block: 'center', behavior: 'instant' })
    })
    await expect(card).toBeInViewport()
    await expect(card).toHaveCSS('opacity', '1')
    if (reducedMotion === 'no-preference') {
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
      await expect(card).not.toBeInViewport()
      // A revealed card must stay readable on the next pass.
      await card.scrollIntoViewIfNeeded()
      await expect(card).toBeInViewport()
      expect(await opacity()).toBe(1)
    }
  })
}

for (const viewport of [
  { name: 'phone', width: 390, height: 844 },
  { name: 'tablet', width: 768, height: 1024 },
]) {
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`${viewport.name} ${colorScheme} loads and reveals every section with static ambient backgrounds @mobile`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport)
      await page.emulateMedia({ colorScheme, reducedMotion: 'no-preference' })
      await page.goto('/')
      await page.evaluate(() => document.fonts.ready)
      expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(
        true
      )

      const ornaments = page.locator('.hero-orb')
      await expect(ornaments).toHaveCount(3)
      for (const ornament of await ornaments.all()) {
        await expect(ornament).toHaveCSS('animation-name', 'none')
      }

      // Check completed entrance/reveal animations, not only element visibility:
      // an opacity-zero ancestor still counts as visible in Playwright.
      for (const section of [
        'home',
        'about',
        'tech-stack',
        'projects',
        'education',
        'home',
      ]) {
        const heading = page.locator(`#${section}-heading`)
        await heading.scrollIntoViewIfNeeded()
        await expect(heading).toBeInViewport()
        await expect
          .poll(() =>
            heading.evaluate((element) => {
              let ancestor: Element | null = element
              while (ancestor) {
                if (Number(getComputedStyle(ancestor).opacity) < 1) return false
                ancestor = ancestor.parentElement
              }
              return true
            })
          )
          .toBe(true)
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= window.innerWidth
          )
        ).toBe(true)
      }

      await expect(
        page.getByRole('navigation', { name: 'Application Dock' })
      ).toBeInViewport()
    })
  }
}
