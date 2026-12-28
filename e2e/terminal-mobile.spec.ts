import { expect, test } from './fixtures'
import { fillTerminalHistory } from './terminal'

for (const viewport of [
  { name: 'phone', width: 390, height: 844 },
  { name: 'tablet', width: 1024, height: 768 },
]) {
  test(`${viewport.name} uses desktop window modes and an unscaled touch input @mobile`, async ({
    page,
  }) => {
    const { width, height } = viewport
    await page.setViewportSize({ width, height })
    await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' })
    await page.goto('/')
    await page
      .getByRole('navigation', { name: 'Application Dock' })
      .getByRole('button', { name: 'Terminal', exact: true })
      .tap()

    const dialog = page.getByRole('dialog', { name: 'Terminal' })
    const input = dialog.getByRole('textbox', { name: 'Terminal command input' })
    const enterFullScreen = dialog.getByRole('button', { name: 'Enter full screen' })
    await expect(dialog).toHaveAttribute('data-window-mode', 'windowed')
    await expect(enterFullScreen).toBeEnabled()
    await expect(enterFullScreen.locator('.terminal-window-control-dot')).toHaveCSS(
      'background-color',
      'rgb(40, 200, 64)'
    )
    await expect(dialog.getByRole('button', { name: 'Resize terminal' })).toBeVisible()
    const originalBounds = await dialog.boundingBox()
    expect(originalBounds).not.toBeNull()

    await input.tap()
    await expect(input).toBeFocused()
    await expect(input).toHaveCSS('font-size', '16px')
    await expect(input).toHaveCSS('outline-style', 'none')
    await expect(dialog.locator('.terminal-input-surface')).toHaveCSS(
      'transform',
      'none'
    )
    await input.fill('saved draft')

    await enterFullScreen.tap()
    await expect(dialog).toHaveAttribute('data-window-mode', 'fullscreen')
    await expect.poll(() => dialog.boundingBox()).toEqual({ x: 0, y: 0, width, height })
    await expect(input).toHaveValue('saved draft')

    await dialog.getByRole('button', { name: 'Exit full screen' }).tap()
    await expect(dialog).toHaveAttribute('data-window-mode', 'windowed')
    await expect.poll(() => dialog.boundingBox()).toEqual(originalBounds)
    await expect(input).toHaveValue('saved draft')
  })
}

test('long output leaves the prompt above the Dock on short screens @mobile', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/')
  const dock = page.getByRole('navigation', { name: 'Application Dock' })
  await dock.getByRole('button', { name: 'Terminal', exact: true }).tap()
  const input = page.getByRole('textbox', { name: 'Terminal command input' })
  await fillTerminalHistory(input)
  for (const size of [
    { width: 320, height: 568 },
    { width: 667, height: 375 },
  ]) {
    await page.setViewportSize(size)
    await expect
      .poll(async () => {
        const prompt = await input.boundingBox()
        const bar = await dock.boundingBox()
        return !!(prompt && bar && prompt.y + prompt.height <= bar.y)
      })
      .toBe(true)
    await expect(input).toBeInViewport({ ratio: 1 })
  }
})
