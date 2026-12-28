import { execFile } from 'node:child_process'
import { readFile, writeFile } from 'node:fs/promises'
import { promisify } from 'node:util'

import { expect, test } from './fixtures'

const run = promisify(execFile)

// The renderer launches Chromium directly, independently of the site's browser.
test('social cover scripts embed a supplied avatar and render a PNG @desktop @chromium-only', async ({
  page,
}, testInfo) => {
  const avatar = testInfo.outputPath('avatar.png')
  const svg = testInfo.outputPath('cover.svg')
  const png = testInfo.outputPath('cover.png')
  const image = await page.screenshot({ clip: { x: 0, y: 0, width: 8, height: 8 } })
  await writeFile(avatar, image)
  await run(process.execPath, [
    'scripts/embed-og-avatar.js',
    '--image',
    avatar,
    '--output',
    svg,
  ])
  expect(await readFile(svg, 'utf8')).toContain(
    'data:image/png;base64,' + image.toString('base64')
  )

  await run(process.execPath, [
    'scripts/build-og-image.js',
    '--input',
    svg,
    '--output',
    png,
  ])
  const output = await readFile(png)
  expect(output.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
  const dimensions = await page.evaluate(async (data) => {
    const cover = new Image()
    cover.src = 'data:image/png;base64,' + data
    await cover.decode()
    return [cover.naturalWidth, cover.naturalHeight]
  }, output.toString('base64'))
  expect(dimensions).toEqual([1200, 630])
})
