import { profile } from './content'
import { expect, test } from './fixtures'
import { fillTerminalHistory } from './terminal'

const terminalAsset = /\/assets\/terminal-[^/]+\.js$/u

test('full screen removes the covered page from keyboard navigation and restores it on exit', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const main = page.getByRole('main')
  const dialog = page.getByRole('dialog', { name: 'Terminal' })
  const dock = page.getByRole('navigation', { name: 'Application Dock' })
  const enter = dialog.getByRole('button', { name: 'Enter full screen' })
  const exit = dialog.getByRole('button', { name: 'Exit full screen' })
  await dock.getByRole('button', { name: 'Terminal', exact: true }).click()
  await enter.click()
  await expect(exit).toBeVisible()
  await expect(dialog.getByRole('textbox')).toBeFocused()
  for (const key of ['Tab', 'Tab', 'Shift+Tab', 'Shift+Tab']) {
    await page.keyboard.press(key)
    const covered = await page.evaluate(
      () =>
        document.activeElement?.closest(
          'header,main,footer,a[href="#main-content"]'
        ) !== null
    )
    expect(covered).toBe(false)
  }
  await dialog.getByRole('button', { name: 'Minimize terminal' }).click()
  await expect(dialog).toBeHidden()
  await main.focus()
  await expect(main).toBeFocused()
  await dock.getByRole('button', { name: 'Restore terminal' }).click()
  await expect(exit).toBeVisible()
  await main.focus()
  await expect(dialog.getByRole('textbox')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(enter).toBeVisible()
  await expect(dialog.getByRole('textbox')).toBeFocused()
  await main.focus()
  await expect(main).toBeFocused()
})

test('portfolio shell completes real paths and restores commands from history @desktop', async ({
  page,
}) => {
  await page.goto('/')
  const launcher = page
    .getByRole('navigation', { name: 'Application Dock' })
    .getByRole('button', { name: 'Terminal', exact: true })
  await launcher.click()
  const input = page.getByRole('textbox', { name: 'Terminal command input' })
  const log = page.getByRole('log', { name: 'Terminal output' })
  const run = async (command: string) => {
    await input.fill(command)
    await input.press('Enter')
  }
  await expect(input).toBeFocused()
  await input.fill('cd pro')
  await input.press('End')
  await input.press('Tab')
  await expect(input).toHaveValue('cd projects/')
  await input.press('Enter')
  await run('cd missing/..')
  await expect(log).toContainText('No such file or directory')
  await run('pwd')
  await expect(log.getByText('/portfolio/projects', { exact: true })).toBeVisible()
  await run('cat ~/links/github')
  await expect(log.getByRole('link')).toHaveAttribute('href', profile.githubUrl)
  await run('man cd')
  await expect(log).toContainText('CD(1)')
  await input.press('Control+r')
  await input.fill('pwd')
  await expect(page.getByRole('status')).toContainText('Enter to recall')
  await expect(page.getByRole('status')).toBeInViewport({ ratio: 1 })
  await input.press('Enter')
  await expect(input).toHaveValue('pwd')
  await run('exit')
  await expect(launcher).toBeFocused()
  await launcher.click()
  await expect(input).toBeFocused()
  await input.press('ArrowUp')
  await expect(input).toHaveValue('exit')

  await input.fill('cd ')
  await input.press('End')
  await input.press('Tab')
  await expect(log).toContainText(/links\/\s+projects\/\s+skills\//u)
  await input.press('Tab')
  await expect(input).not.toBeFocused()
})

test('terminal downloads without a popup and can be dismissed before opening @desktop', async ({
  page,
}) => {
  let releaseDownload!: () => void
  const downloadGate = new Promise<void>((resolve) => {
    releaseDownload = resolve
  })
  await page.route(terminalAsset, async (route) => {
    await downloadGate
    await route.continue()
  })
  await page.goto('/')
  const opener = page
    .getByRole('navigation', { name: 'Application Dock' })
    .getByRole('button', { name: 'Terminal', exact: true })
  const downloadStarted = page.waitForRequest(terminalAsset)
  // Start from keyboard focus: Safari does not focus buttons on pointer clicks.
  await opener.focus()
  await opener.press('Enter')
  await downloadStarted
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('status')).toHaveCount(0)
  await expect(opener).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(opener).toBeFocused()
  const loaded = page.waitForResponse(terminalAsset)
  releaseDownload()
  await loaded
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await opener.click()
  await expect(
    page.getByRole('textbox', { name: 'Terminal command input' })
  ).toBeFocused()
})

test.describe('terminal download recovery', () => {
  test.use({ expectedAssetFailures: [terminalAsset] })

  test('a failed download keeps the page usable and offers retry and reload @desktop', async ({
    page,
  }) => {
    let failures = 0
    await page.route(terminalAsset, async (route) => {
      failures += 1
      await route.abort('failed')
    })
    await page.goto('/')
    const opener = page
      .getByRole('navigation', { name: 'Application Dock' })
      .getByRole('button', { name: 'Terminal', exact: true })
    await opener.click()
    await expect(page.getByRole('alert')).toContainText('could not load')
    expect(failures).toBeGreaterThanOrEqual(1)
    await expect(page.getByRole('main')).toBeVisible()
    await page.getByRole('button', { name: 'Retry', exact: true }).click()
    await expect(page.getByRole('alert')).toContainText('could not load')
    await page.getByRole('button', { name: 'Close terminal' }).click()
    await expect(opener).toBeFocused()
    await page.getByRole('button', { name: 'Switch to dark mode' }).click()
    await expect(page.locator('html')).toHaveClass(/dark/u)
    await opener.click()
    await expect(page.getByRole('alert')).toBeVisible()
    await page.unroute(terminalAsset)
    await Promise.all([
      page.waitForEvent('load'),
      page.getByRole('button', { name: 'Reload page' }).click(),
    ])
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await opener.click()
    await expect(
      page.getByRole('textbox', { name: 'Terminal command input' })
    ).toBeFocused()
    await expect(page.locator('html')).toHaveClass(/dark/u)
  })
})

test('terminal drag stays within the viewport and Escape restores its opener @desktop', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const opener = page
    .getByRole('navigation', { name: 'Application Dock' })
    .getByRole('button', { name: 'Terminal', exact: true })
  await opener.click()
  const dialog = page.getByRole('dialog', { name: 'Terminal' })
  await expect(
    page.getByRole('textbox', { name: 'Terminal command input' })
  ).toBeFocused()
  const titleBar = page.getByTestId('terminal-titlebar')
  const before = await dialog.boundingBox()
  const handle = await titleBar.boundingBox()
  if (!before || !handle) throw new Error('Terminal bounds are unavailable')
  const x = handle.x + handle.width / 2
  const y = handle.y + handle.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 90, y + 60, { steps: 10 })
  await page.mouse.up()
  await expect
    .poll(async () => (await dialog.boundingBox())?.x)
    .toBeGreaterThan(before.x + 30)
  const after = await dialog.boundingBox()
  const viewport = page.viewportSize()
  if (!after || !viewport) throw new Error('Terminal bounds are unavailable')
  expect(after.x).toBeGreaterThanOrEqual(0)
  expect(after.x + after.width).toBeLessThanOrEqual(viewport.width)
  expect(after.y + after.height).toBeLessThanOrEqual(viewport.height)
  await page.keyboard.press('Escape')
  await expect(opener).toBeFocused()
  await expect(dialog).toHaveCount(0)
})

test('all traffic-light symbols appear together on hover and minimize preserves the session @desktop', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page
    .getByRole('navigation', { name: 'Application Dock' })
    .getByRole('button', { name: 'Terminal', exact: true })
    .click()
  const input = page.getByRole('textbox', { name: 'Terminal command input' })
  const output = page.getByRole('log', { name: 'Terminal output' })
  await input.fill('pwd')
  await input.press('Enter')
  await input.fill('unfinished command')

  const glyphs = page.locator('.terminal-window-control__glyph')
  await expect(glyphs).toHaveCount(3)
  for (const glyph of await glyphs.all()) {
    await expect(glyph).toHaveCSS('opacity', '0')
  }
  await page.getByRole('button', { name: 'Close terminal' }).hover()
  for (const glyph of await glyphs.all()) {
    await expect(glyph).toHaveCSS('opacity', '1')
  }
  await input.hover()
  for (const glyph of await glyphs.all()) {
    await expect(glyph).toHaveCSS('opacity', '0')
  }

  await page.getByRole('button', { name: 'Minimize terminal' }).click()
  await expect(page.getByRole('dialog', { name: 'Terminal' })).toHaveCount(0)
  const restore = page.getByRole('button', { name: 'Restore terminal' })
  await expect(restore).toBeFocused()
  await restore.click()
  await expect(input).toBeFocused()
  await expect(input).toHaveValue('unfinished command')
  await expect(output).toContainText('~ % pwd')
})

test('minimize and restore preserve the editing caret @desktop', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page
    .getByRole('navigation', { name: 'Application Dock' })
    .getByRole('button', { name: 'Terminal', exact: true })
    .click()
  const input = page.getByRole('textbox', { name: 'Terminal command input' })
  await input.fill('abcdef')
  await input.press('Home')
  await input.press('ArrowRight')
  await input.press('ArrowRight')

  await page.getByRole('button', { name: 'Minimize terminal' }).click()
  await page.getByRole('button', { name: 'Restore terminal' }).click()
  await expect(input).toBeFocused()
  await input.press('X')

  await expect(input).toHaveValue('abXcdef')
  await expect(page.locator('.terminal-caret-prefix')).toHaveText('abX')
})

test('minimize and restore preserve the scrollback position @desktop', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page
    .getByRole('navigation', { name: 'Application Dock' })
    .getByRole('button', { name: 'Terminal', exact: true })
    .click()
  const input = page.getByRole('textbox', { name: 'Terminal command input' })
  const screen = page.locator('.terminal-screen')
  for (let index = 0; index < 4; index += 1) {
    await input.fill('help')
    await input.press('Enter')
  }
  await expect
    .poll(async () => screen.evaluate((element) => element.scrollTop))
    .toBeGreaterThan(0)
  await screen.evaluate((element) => {
    element.scrollTop = 0
  })

  await page.getByRole('button', { name: 'Minimize terminal' }).click()
  await page.getByRole('button', { name: 'Restore terminal' }).click()

  await expect(input).toBeFocused()
  await expect.poll(async () => screen.evaluate((element) => element.scrollTop)).toBe(0)
  await expect(page.getByRole('log')).toContainText(
    "Type 'help' for commands or 'ls' to explore."
  )
})

test('title-bar zoom survives a full-screen round trip and restores the original bounds @desktop', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page
    .getByRole('navigation', { name: 'Application Dock' })
    .getByRole('button', { name: 'Terminal', exact: true })
    .click()
  const dialog = page.getByRole('dialog', { name: 'Terminal' })
  const input = page.getByRole('textbox', { name: 'Terminal command input' })
  await expect(input).toBeFocused()
  const initialBounds = await dialog.boundingBox()
  const viewport = page.viewportSize()
  if (!initialBounds || !viewport) throw new Error('Terminal bounds are unavailable')
  await input.fill('saved draft')

  await page.getByTestId('terminal-titlebar').dblclick()
  await expect(dialog).toHaveAttribute('data-window-mode', 'zoomed')
  const main = page.getByRole('main')
  await main.focus()
  await expect(input).toBeFocused()
  const zoomedBounds = {
    x: 12,
    y: 12,
    width: viewport.width - 24,
    height: viewport.height - 24,
  }
  await expect.poll(async () => await dialog.boundingBox()).toEqual(zoomedBounds)

  await page.getByRole('button', { name: 'Enter full screen' }).click()
  await expect(dialog).toHaveAttribute('data-window-mode', 'fullscreen')
  await expect
    .poll(async () => await dialog.boundingBox())
    .toEqual({ x: 0, y: 0, width: viewport.width, height: viewport.height })
  await expect(input).toHaveValue('saved draft')

  await page.getByTestId('terminal-titlebar').dblclick()
  await expect(dialog).toHaveAttribute('data-window-mode', 'fullscreen')
  await page.getByRole('button', { name: 'Exit full screen' }).click()
  await expect(dialog).toHaveAttribute('data-window-mode', 'zoomed')
  await expect.poll(async () => await dialog.boundingBox()).toEqual(zoomedBounds)

  await page.getByTestId('terminal-titlebar').dblclick()
  await expect(dialog).toHaveAttribute('data-window-mode', 'windowed')
  await expect.poll(async () => await dialog.boundingBox()).toEqual(initialBounds)
  await main.focus()
  await expect(main).toBeFocused()

  const resize = page.getByRole('button', { name: 'Resize terminal' })
  await resize.focus()
  await resize.press('ArrowRight')
  await resize.press('ArrowDown')
  await expect
    .poll(async () => (await dialog.boundingBox())?.width)
    .toBeGreaterThan(initialBounds.width)
  await expect
    .poll(async () => (await dialog.boundingBox())?.height)
    .toBeGreaterThan(initialBounds.height)
})

test('an open terminal remains usable when the viewport becomes narrow @mobile', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const mobileViewport = page.viewportSize()
  if (!mobileViewport) throw new Error('Mobile viewport is unavailable')
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/')
  await page
    .getByRole('navigation', { name: 'Application Dock' })
    .getByRole('button', { name: 'Terminal', exact: true })
    .click()
  const dialog = page.getByRole('dialog', { name: 'Terminal' })
  const input = page.getByRole('textbox', { name: 'Terminal command input' })
  await expect(input).toBeFocused()
  await fillTerminalHistory(input)
  await page.setViewportSize(mobileViewport)

  await expect
    .poll(async () => {
      const bounds = await dialog.boundingBox()
      return Boolean(
        bounds &&
        bounds.x >= 0 &&
        bounds.y >= 0 &&
        bounds.x + bounds.width <= mobileViewport.width &&
        bounds.y + bounds.height <= mobileViewport.height
      )
    })
    .toBe(true)
  await expect(input).toBeInViewport({ ratio: 1 })
  await input.fill('pwd')
  await input.press('Enter')
  await expect(page.getByRole('log', { name: 'Terminal output' })).toContainText(
    '~ % pwd'
  )
  await expect(input).toBeInViewport()
  await expect(page.getByRole('button', { name: 'Close terminal' })).toBeInViewport()
  await expect(page.getByRole('button', { name: 'Minimize terminal' })).toBeInViewport()
  const sizeControl = page.getByRole('button', { name: 'Enter full screen' })
  await expect(sizeControl).toBeInViewport()
  await expect(sizeControl).toBeEnabled()
})

test('the green button never opens an arrangement menu and directly toggles full screen @desktop', async ({
  page,
}) => {
  await page.clock.install()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page
    .getByRole('navigation', { name: 'Application Dock' })
    .getByRole('button', { name: 'Terminal', exact: true })
    .click()
  const dialog = page.getByRole('dialog', { name: 'Terminal' })
  const input = page.getByRole('textbox', { name: 'Terminal command input' })
  await input.fill('saved draft')
  const green = page.getByRole('button', { name: 'Enter full screen' })
  // Advance past the former hover-menu delay without sleeping in real time.
  await green.hover()
  await page.clock.runFor(600)
  await expect(page.getByRole('menu')).toHaveCount(0)
  await expect(green).not.toHaveAttribute('aria-haspopup')

  await green.click()
  await expect(dialog).toHaveAttribute('data-window-mode', 'fullscreen')
  await expect(input).toHaveValue('saved draft')
  await page.getByRole('button', { name: 'Exit full screen' }).click()
  await expect(dialog).toHaveAttribute('data-window-mode', 'windowed')
})

test('the block caret follows Unicode and horizontally scrolled drafts @desktop', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page
    .getByRole('navigation', { name: 'Application Dock' })
    .getByRole('button', { name: 'Terminal', exact: true })
    .click()
  const input = page.getByRole('textbox', { name: 'Terminal command input' })
  const prefix = page.locator('.terminal-caret-prefix')

  for (const draft of ['你好🙂help', '你好🙂help'.repeat(30)]) {
    await input.fill(draft)
    await input.press('End')
    await expect(prefix).toHaveText(draft)
    await expect
      .poll(async () =>
        page.locator('.terminal-input-wrap').evaluate((wrapper) => {
          const inputBounds = wrapper.querySelector('input')?.getBoundingClientRect()
          const prefixBounds = wrapper
            .querySelector('.terminal-caret-prefix')
            ?.getBoundingClientRect()
          const cursorBounds = wrapper
            .querySelector('.terminal-cursor')
            ?.getBoundingClientRect()
          if (!inputBounds || !prefixBounds || !cursorBounds) {
            throw new Error('Terminal caret geometry is unavailable')
          }
          return {
            aligned: Math.abs(cursorBounds.left - prefixBounds.right) < 1,
            alignmentError: Math.abs(cursorBounds.left - prefixBounds.right),
            insideLeft: cursorBounds.left >= inputBounds.left,
            insideRight: cursorBounds.right <= inputBounds.right + 1,
          }
        })
      )
      .toMatchObject({ aligned: true, insideLeft: true, insideRight: true })
  }
  await expect
    .poll(async () => input.evaluate((element) => element.scrollLeft))
    .toBeGreaterThan(0)
})

test('the dark terminal retains readable prompt, input, and title colors @desktop', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Switch to dark mode' }).click()
  await page
    .getByRole('navigation', { name: 'Application Dock' })
    .getByRole('button', { name: 'Terminal', exact: true })
    .click()
  await expect(page.getByRole('dialog', { name: 'Terminal' })).toHaveAttribute(
    'data-theme',
    'dark'
  )
  await expect(page.locator('.terminal-prompt')).toHaveCSS(
    'color',
    'rgb(239, 162, 199)'
  )
  await expect(page.getByRole('textbox', { name: 'Terminal command input' })).toHaveCSS(
    'color',
    'rgb(240, 240, 240)'
  )
  await expect(page.locator('.terminal-title')).toHaveCSS('color', 'rgb(222, 222, 222)')
})
