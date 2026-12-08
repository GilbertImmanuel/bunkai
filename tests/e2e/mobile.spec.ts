import { expect, test } from '@playwright/test'

/**
 * Stage 0 pins the current phone behaviour and records the target.
 *
 * The `fixme` tests are Stage 2 of docs/designs/bunkai-v0.2.0.md. Flip each
 * one to `test` as the surface lands, so CI stays meaningful in between.
 */
test.describe('phone layout', () => {
  test('current build shows the desktop guard at 390', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByTestId('desktop-guard')).toBeVisible()
  })

  test.fixme('renders the reading page and chunk buttons at 390', async ({ page }) => {
    await page.goto('/')
    await page.getByTestId('sample-card').click()
    await expect(page.getByTestId('workspace-view')).toBeVisible()
    await expect(page.locator('[data-chunk]')).toHaveCount(6)
  })

  test.fixme('opens the breakdown as a non-modal sheet', async ({ page }) => {
    await page.goto('/')
    await page.getByTestId('sample-card').click()
    await page.locator('[data-chunk]').nth(1).click()

    const sheet = page.getByTestId('breakdown-sidebar')
    await expect(sheet).toBeVisible()
    await expect(page.locator('[data-testid="reading-sheet"]')).toBeVisible()
    await expect(page.locator('.drawer-scrim')).toHaveCount(0)
  })

  test.fixme('opens history as a drawer', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Expand history' }).click()
    await expect(page.getByTestId('history-panel')).toBeVisible()
  })

  test.fixme('meets the 44px touch target minimum', async ({ page }) => {
    await page.goto('/')
    await page.getByTestId('sample-card').click()

    const targets = page.locator('button:visible')
    const count = await targets.count()

    for (let index = 0; index < count; index += 1) {
      const box = await targets.nth(index).boundingBox()
      if (!box) continue
      expect(Math.min(box.width, box.height), `target ${index}`).toBeGreaterThanOrEqual(44)
    }
  })
})
