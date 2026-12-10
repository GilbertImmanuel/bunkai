import { expect, test } from '@playwright/test'

test.describe('phone layout', () => {
  test('renders the reading page and chunk buttons at 390', async ({ page }) => {
    await page.goto('/')
    await page.getByTestId('sample-card').click()
    await expect(page.getByTestId('workspace-view')).toBeVisible()
    await expect(page.locator('[data-chunk]')).toHaveCount(6)
  })

  test('opens the breakdown as a non-modal sheet', async ({ page }) => {
    await page.goto('/')
    await page.getByTestId('sample-card').click()
    await page.locator('[data-chunk]').nth(1).click()

    const sheet = page.getByTestId('sidebar-panel')
    await expect(sheet).toBeVisible()
    await expect(sheet).toHaveAttribute('data-surface', 'sheet')
    await expect(sheet).not.toHaveAttribute('aria-modal', 'true')
    await expect(page.locator('[data-testid="reading-sheet"]')).toBeVisible()
    await expect(page.locator('.drawer-scrim')).toHaveCount(0)
  })

  test('opens history as a drawer and closes it with Escape', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Toggle history' }).click()

    await expect(page.getByTestId('history-panel')).toBeVisible()
    await expect(page.getByTestId('history-list')).toBeVisible()

    await page.keyboard.press('Escape')
    await expect(page.getByTestId('history-panel')).toBeHidden()
  })

  test('closes the history drawer with a left swipe', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Toggle history' }).click()
    await expect(page.getByTestId('history-panel')).toBeVisible()

    await page.getByTestId('history-panel').evaluate((drawer) => {
      const fire = (type: string, x: number) => {
        drawer.dispatchEvent(
          new PointerEvent(type, {
            pointerType: 'touch',
            clientX: x,
            clientY: 300,
            bubbles: true,
          }),
        )
      }

      fire('pointerdown', 300)
      fire('pointermove', 260)
      fire('pointermove', 160)
      fire('pointerup', 160)
    })

    await expect(page.getByTestId('history-panel')).toBeHidden()
  })

  test('opens settings full screen and reaches the data tab', async ({ page }) => {
    await page.goto('/')
    await page.getByTestId('settings-toggle').click()

    const settings = page.getByTestId('ai-settings')
    await expect(settings).toBeVisible()
    await expect(settings).toContainText('AI breakdowns')
    await expect(settings.getByRole('heading', { name: 'Connection' })).toBeVisible()
    await expect(settings.getByRole('heading', { name: 'Access' })).toBeVisible()

    const actions = settings.locator('.actions .button:visible')
    await expect(actions).toHaveCount(3)
    const viewport = page.viewportSize()!
    for (let index = 0; index < 3; index += 1) {
      const box = await actions.nth(index).boundingBox()
      expect(box!.height, `action ${index}`).toBeGreaterThanOrEqual(44)
      expect(box!.y + box!.height, `action ${index} in view`).toBeLessThanOrEqual(
        viewport.height + 1,
      )
    }

    await page.getByTestId('settings-tab-data').click()
    await expect(settings).toContainText('Local data')
    await expect(page.getByRole('button', { name: 'Export sessions' })).toBeVisible()

    await settings.getByRole('button', { name: 'Close settings' }).click()
    await expect(settings).toHaveCount(0)
  })

  test('renders the tree with the role above the Japanese at 390', async ({ page }) => {
    await page.goto('/')
    await page.getByTestId('sample-card').click()
    await page.getByTestId('workspace-view').waitFor()

    const map = page.getByTestId('sentence-map')
    await map.getByRole('button', { name: 'Tree', exact: true }).click()
    await expect(map.getByTestId('map-tree-core')).toBeVisible()

    const node = map.locator('.tree-node').first()
    const roleBox = await node.locator('.tree-role').boundingBox()
    const jpBox = await node.locator('.map-jp').boundingBox()
    const dotBox = await node.locator('.map-dot').boundingBox()

    expect(roleBox).toBeTruthy()
    expect(jpBox).toBeTruthy()
    expect(dotBox).toBeTruthy()
    expect(jpBox!.y).toBeGreaterThan(roleBox!.y + roleBox!.height - 2)
    // The role text is nudged down 2px optically, so its ink centre sits on the dot centre.
    expect(
      Math.abs(dotBox!.y + dotBox!.height - (roleBox!.y + roleBox!.height - 2)),
    ).toBeLessThanOrEqual(1)

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    )
    expect(overflow).toBe(false)
  })

  test('expands the sheet to a modal full screen and collapses with Escape', async ({ page }) => {
    await page.goto('/')
    await page.getByTestId('sample-card').click()
    await page.locator('[data-chunk]').nth(1).click()

    const sheet = page.getByTestId('sidebar-panel')
    const grip = page.getByRole('button', { name: 'Expand breakdown' })
    await expect(grip).toBeVisible()
    await grip.click()

    await expect(sheet).toHaveAttribute('data-expanded', 'true')
    await expect(sheet).toHaveAttribute('role', 'dialog')
    await expect(sheet).toHaveAttribute('aria-modal', 'true')
    await expect(page.getByTestId('drawer-scrim')).toBeVisible()

    const viewport = page.viewportSize()!
    const box = await sheet.boundingBox()
    expect(box!.height).toBeGreaterThanOrEqual(viewport.height - 1)
    expect(await sheet.evaluate((element) => element.contains(document.activeElement))).toBe(true)

    await page.keyboard.press('Shift+Tab')
    expect(await sheet.evaluate((element) => element.contains(document.activeElement))).toBe(true)

    await page.keyboard.press('Escape')
    await expect(sheet).toHaveAttribute('data-expanded', 'false')
    await expect(sheet).toHaveAttribute('role', 'region')
    await expect(sheet).not.toHaveAttribute('aria-modal', 'true')
    await expect(page.getByTestId('drawer-scrim')).toHaveCount(0)
    await expect(page.locator('[data-chunk="2"]')).toHaveAttribute('aria-pressed', 'true')

    await page.keyboard.press('Escape')
    await expect(page.getByTestId('breakdown-sidebar')).toHaveAttribute('data-open', 'false')
    await expect(sheet).toHaveAttribute('aria-hidden', 'true')
    await expect(page.locator('[data-chunk="2"]')).toHaveAttribute('aria-pressed', 'true')
  })

  test('drags the sheet up to full, down to half, then dismisses it', async ({ page }) => {
    await page.goto('/')
    await page.getByTestId('sample-card').click()
    await page.locator('[data-chunk]').nth(1).click()

    const sheet = page.getByTestId('sidebar-panel')
    const sidebar = page.getByTestId('breakdown-sidebar')
    const grip = page.locator('.sheet-grip')

    await expect(sidebar).toHaveAttribute('data-open', 'true')
    await page.waitForTimeout(450)

    const dragBy = async (deltaY: number) => {
      const box = (await grip.boundingBox())!
      const x = box.x + box.width / 2
      const y = box.y + box.height / 2
      await page.mouse.move(x, y)
      await page.mouse.down()
      await page.mouse.move(x, y + deltaY, { steps: 12 })
      await page.mouse.up()
    }

    await dragBy(-220)
    await expect(sheet).toHaveAttribute('data-expanded', 'true')
    await expect(sheet).toHaveAttribute('role', 'dialog')
    await page.waitForTimeout(450)

    await dragBy(320)
    await expect(sheet).toHaveAttribute('data-expanded', 'false')
    await expect(sheet).toHaveAttribute('role', 'region')
    await expect(sidebar).toHaveAttribute('data-open', 'true')
    await page.waitForTimeout(450)

    await dragBy(140)
    await expect(sidebar).toHaveAttribute('data-open', 'false')
    await expect(page.locator('[data-chunk="2"]')).toHaveAttribute('aria-pressed', 'true')
  })

  test('keeps the sheet anchored to the bottom while dragging down', async ({ page }) => {
    await page.goto('/')
    await page.getByTestId('sample-card').click()
    await page.locator('[data-chunk]').nth(1).click()

    const sheet = page.getByTestId('sidebar-panel')
    await page.getByRole('button', { name: 'Expand breakdown' }).click()
    await expect(sheet).toHaveAttribute('data-expanded', 'true')

    const box = (await page.locator('.sheet-grip').boundingBox())!
    const x = box.x + box.width / 2
    const y = box.y + box.height / 2

    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x, y + 300, { steps: 12 })

    const viewport = page.viewportSize()!
    const mid = (await sheet.boundingBox())!
    expect(mid.y).toBeGreaterThan(0)
    expect(Math.abs(mid.y + mid.height - viewport.height)).toBeLessThanOrEqual(1)

    await page.mouse.up()
    await expect(sheet).toHaveAttribute('data-expanded', 'false')
  })

  test('rubber-bands past both height bounds and springs back', async ({ page }) => {
    await page.goto('/')
    await page.getByTestId('sample-card').click()
    await page.locator('[data-chunk]').nth(1).click()

    const sheet = page.getByTestId('sidebar-panel')
    const sidebar = page.getByTestId('breakdown-sidebar')
    const grip = page.locator('.sheet-grip')
    await expect(sidebar).toHaveAttribute('data-open', 'true')
    await page.waitForTimeout(450)

    const viewport = page.viewportSize()!

    await grip.evaluate((element) => {
      const fire = (type: string, clientY: number) => {
        element.dispatchEvent(
          new PointerEvent(type, { pointerType: 'touch', clientX: 195, clientY, bubbles: true }),
        )
      }
      fire('pointerdown', 400)
      fire('pointermove', 900)
    })

    const low = (await sheet.boundingBox())!
    expect(low.height).toBeLessThan(64)

    await grip.evaluate((element) => {
      element.dispatchEvent(
        new PointerEvent('pointerup', {
          pointerType: 'touch',
          clientX: 195,
          clientY: 900,
          bubbles: true,
        }),
      )
    })
    await expect(sidebar).toHaveAttribute('data-open', 'false')

    await page.locator('[data-chunk]').nth(1).click()
    await expect(sidebar).toHaveAttribute('data-open', 'true')
    await page.waitForTimeout(450)

    await grip.evaluate((element) => {
      const fire = (type: string, clientY: number) => {
        element.dispatchEvent(
          new PointerEvent(type, { pointerType: 'touch', clientX: 195, clientY, bubbles: true }),
        )
      }
      fire('pointerdown', 400)
      fire('pointermove', -200)
    })

    const high = (await sheet.boundingBox())!
    expect(high.height).toBeGreaterThan(viewport.height + 1)

    await grip.evaluate((element) => {
      element.dispatchEvent(
        new PointerEvent('pointerup', {
          pointerType: 'touch',
          clientX: 195,
          clientY: -200,
          bubbles: true,
        }),
      )
    })
    await expect(sheet).toHaveAttribute('data-expanded', 'true')
    await page.waitForTimeout(500)

    const settled = (await sheet.boundingBox())!
    expect(Math.abs(settled.height - viewport.height)).toBeLessThanOrEqual(1)
  })

  test('meets the 44px target minimum on chrome controls', async ({ page }) => {
    await page.goto('/')
    await page.getByTestId('sample-card').click()

    const targets = page.locator(
      '.icon-btn:visible, .btn:visible, .sheet-grip:visible, [data-chunk]:visible',
    )
    const count = await targets.count()

    for (let index = 0; index < count; index += 1) {
      const box = await targets.nth(index).boundingBox()
      if (!box) continue
      expect(Math.min(box.width, box.height), `target ${index}`).toBeGreaterThanOrEqual(44)
    }
  })
})
