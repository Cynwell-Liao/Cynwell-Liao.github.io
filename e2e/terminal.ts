import { firstSkillCategory } from './content'
import { expect } from './fixtures'

import type { Locator } from '@playwright/test'

export async function fillTerminalHistory(input: Locator) {
  const screen = input.page().locator('.terminal-screen')
  await input.fill('skills')
  await input.press('Enter')
  if (!firstSkillCategory) throw new Error('Missing skill category')
  await expect(screen.getByRole('log')).toContainText(firstSkillCategory.title)

  // Keep the transcript long even when the portfolio lists very few skills.
  await input.fill('help')
  await input.press('Enter')
  await expect
    .poll(
      () => screen.evaluate((element) => element.scrollHeight - element.clientHeight),
      { message: 'Expected output to overflow the terminal before resizing' }
    )
    .toBeGreaterThan(0)
}
