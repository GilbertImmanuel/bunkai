import { expect, test, type Locator } from '@playwright/test'

test.describe('phone layout', () => {
  test('renders the reading page and chunk buttons at 390', async ({ page }) => {
    await page.goto('/')
    await page.getByTestId('sample-card').click()
    await expect(page.getByTestId('workspace-view')).toBeVisible()
    await expect(page.locator('[data-chunk]')).toHaveCount(6)
  })

  test('uses the system Japanese serif on phones', async ({ page }) => {
    const requests: string[] = []
    page.on('request', (request) => requests.push(request.url()))
    await page.goto('/')
    await page.getByTestId('sample-card').click()
    await expect(page.getByTestId('workspace-view')).toBeVisible()
    await page.evaluate(() => document.fonts.ready)

    const fontFamily = await page
      .locator('[data-chunk="1"]')
      .evaluate((element) => getComputedStyle(element).fontFamily)
    expect(fontFamily).toContain('Yu Mincho')
    expect(fontFamily).not.toContain('Shippori')
    expect(requests.some((url) => /shippori/i.test(url))).toBe(false)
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
    const burger = page.getByRole('button', { name: 'Toggle history' })
    const drawer = page.getByTestId('history-panel')

    await burger.click()
    await expect(drawer).toBeVisible()
    await expect(page.getByTestId('history-list')).toBeVisible()

    await page.keyboard.press('Escape')
    await expect(drawer).toBeHidden()
    await expect(burger).toBeFocused()

    await burger.click()
    await expect(drawer).toBeVisible()
    await page.mouse.click(370, 400)
    await expect(drawer).toBeHidden()
    await expect(burger).toBeFocused()
  })

  test('focuses the search and traps Tab inside the history drawer', async ({ page }) => {
    await page.goto('/')
    const burger = page.getByRole('button', { name: 'Toggle history' })
    const drawer = page.getByTestId('history-panel')

    await burger.click()
    await expect(page.getByLabel('Search sessions')).toBeFocused()
    await expect(drawer).toHaveAttribute('role', 'dialog')
    await expect(drawer).toHaveAttribute('aria-modal', 'true')
    await expect(page.getByTestId('topbar')).toHaveAttribute('inert', '')
    await expect(page.locator('#main-content')).toHaveAttribute('inert', '')
    await expect(page.getByRole('button', { name: 'Close history' })).toHaveAttribute(
      'tabindex',
      '-1',
    )

    for (let index = 0; index < 8; index += 1) {
      await page.keyboard.press('Tab')
      expect(await drawer.evaluate((element) => element.contains(document.activeElement))).toBe(
        true,
      )
    }

    for (let index = 0; index < 8; index += 1) {
      await page.keyboard.press('Shift+Tab')
      expect(await drawer.evaluate((element) => element.contains(document.activeElement))).toBe(
        true,
      )
    }

    const focusables = `button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])`

    await drawer.evaluate((element, selector) => {
      const items = Array.from(element.querySelectorAll<HTMLElement>(selector)).filter(
        (item) => item.getClientRects().length > 0,
      )
      items[items.length - 1].focus()
    }, focusables)
    await page.keyboard.press('Tab')
    expect(
      await drawer.evaluate((element, selector) => {
        const items = Array.from(element.querySelectorAll<HTMLElement>(selector)).filter(
          (item) => item.getClientRects().length > 0,
        )
        return document.activeElement === items[0]
      }, focusables),
    ).toBe(true)

    await drawer.evaluate((element, selector) => {
      const items = Array.from(element.querySelectorAll<HTMLElement>(selector)).filter(
        (item) => item.getClientRects().length > 0,
      )
      items[0].focus()
    }, focusables)
    await page.keyboard.press('Shift+Tab')
    expect(
      await drawer.evaluate((element, selector) => {
        const items = Array.from(element.querySelectorAll<HTMLElement>(selector)).filter(
          (item) => item.getClientRects().length > 0,
        )
        return document.activeElement === items[items.length - 1]
      }, focusables),
    ).toBe(true)
  })

  test('selecting a session closes the drawer and focuses the reading page', async ({ page }) => {
    await page.goto('/')
    const drawer = page.getByTestId('history-panel')

    await page.getByRole('button', { name: 'Toggle history' }).click()
    await page.locator('[data-history-id="s-b"]').click()

    await expect(drawer).toBeHidden()
    await expect(page.getByTestId('workspace-view')).toBeVisible()
    await expect(page.locator('#main-content')).toBeFocused()
  })

  test('new breakdown closes the drawer and focuses the paste input', async ({ page }) => {
    await page.goto('/')
    const drawer = page.getByTestId('history-panel')

    await page.getByRole('button', { name: 'Toggle history' }).click()
    await page.getByRole('button', { name: 'Start a new breakdown' }).click()

    await expect(drawer).toBeHidden()
    await expect(page.getByTestId('home-view')).toBeVisible()
    await expect(page.getByRole('textbox', { name: 'Japanese sentence' })).toBeFocused()
  })

  test('closes the session menu before the drawer on Escape', async ({ page }) => {
    await page.goto('/')
    const burger = page.getByRole('button', { name: 'Toggle history' })
    const drawer = page.getByTestId('history-panel')

    await burger.click()
    const trigger = page.locator('.history-menu-trigger').first()
    await trigger.click()

    const menu = page.getByRole('menu')
    await expect(menu).toBeVisible()

    await page.keyboard.press('Escape')
    await expect(menu).toHaveCount(0)
    await expect(drawer).toBeVisible()
    await expect(trigger).toBeFocused()

    await page.keyboard.press('Escape')
    await expect(drawer).toBeHidden()
    await expect(burger).toBeFocused()
  })

  test('history drawer keeps workspace shortcuts inactive', async ({ page }) => {
    await page.goto('/')
    await page.getByTestId('sample-card').click()
    await expect(page.getByTestId('workspace-view')).toBeVisible()
    await expect(page.getByTestId('breakdown-sidebar')).toHaveAttribute('data-open', 'false')

    await page.getByRole('button', { name: 'Toggle history' }).click()
    await expect(page.getByTestId('history-panel')).toBeVisible()
    await page.getByTestId('history-panel').getByRole('button', { name: 'Bunkai home' }).focus()
    await page.keyboard.press('1')

    await expect(page.getByTestId('breakdown-sidebar')).toHaveAttribute('data-open', 'false')
    await expect(page.getByTestId('history-panel')).toBeVisible()
    await expect(page.getByTestId('sidebar-pager')).toContainText('05')
  })

  test('closes history before the breakdown sheet on Escape', async ({ page }) => {
    await page.goto('/')
    await page.getByTestId('sample-card').click()
    await page.locator('[data-chunk]').nth(1).click()

    const sheet = page.getByTestId('sidebar-panel')
    await expect(page.getByTestId('breakdown-sidebar')).toHaveAttribute('data-open', 'true')

    await page.getByRole('button', { name: 'Toggle history' }).click()
    await page.keyboard.press('Escape')

    await expect(page.getByTestId('history-panel')).toBeHidden()
    await expect(page.getByTestId('breakdown-sidebar')).toHaveAttribute('data-open', 'true')
    await expect(sheet).toHaveAttribute('data-expanded', 'false')
  })

  test('closes the history drawer with a left swipe', async ({ page }) => {
    await page.goto('/')
    const burger = page.getByRole('button', { name: 'Toggle history' })
    await burger.click()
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
    await expect(burger).toBeFocused()
  })

  test('opens settings full screen and reaches the data tab', async ({ page }) => {
    await page.goto('/')
    await page.getByTestId('settings-toggle').click()

    const settings = page.getByTestId('ai-settings')
    await expect(settings).toBeVisible()
    await expect(settings).toContainText('AI breakdowns')
    await expect(settings.getByRole('heading', { name: 'Connection' })).toBeVisible()
    await expect(settings.getByRole('heading', { name: 'Access' })).toBeVisible()
    await settings.getByLabel('Provider').selectOption('opencode')
    await expect(settings.getByLabel('Plan')).toBeVisible()
    await expect(settings.getByLabel('Proxy base URL')).toBeVisible()

    const thumb = page.locator('.settings-thumb')
    await expect(thumb).toHaveAttribute('data-tab', 'ai')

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
    await expect(thumb).toHaveAttribute('data-tab', 'data')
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

  test.describe('phone landscape', () => {
    test('keeps the sheet pager and settings actions inside a short viewport', async ({
      browser,
    }) => {
      const context = await browser.newContext({
        baseURL: 'http://127.0.0.1:4173',
        viewport: { width: 844, height: 390 },
        screen: { width: 844, height: 390 },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 3,
      })
      const page = await context.newPage()

      try {
        await page.goto('/')
        await page.getByTestId('sample-card').click()
        await page.getByTestId('workspace-view').waitFor()
        await page.locator('[data-chunk]').nth(1).click()

        const sheet = page.getByTestId('sidebar-panel')
        await expect(sheet).toBeVisible()
        await page.waitForTimeout(450)

        const head = await page.locator('.sidebar-head').boundingBox()
        const foot = await page.locator('.sidebar-foot').boundingBox()
        expect(head).toBeTruthy()
        expect(foot).toBeTruthy()
        expect(head!.height).toBeLessThanOrEqual(60)
        expect(foot!.y + foot!.height).toBeLessThanOrEqual(390)

        await page.getByTestId('settings-toggle').click()
        const settings = page.getByTestId('ai-settings')
        await expect(settings).toBeVisible()
        await page.waitForTimeout(300)

        const actions = settings.locator('.settings-actions .actions .button:visible')
        await expect(actions).toHaveCount(3)

        const boxes = []
        for (let index = 0; index < 3; index += 1) {
          const box = await actions.nth(index).boundingBox()
          expect(box).toBeTruthy()
          boxes.push(box!)
          expect(box!.y + box!.height).toBeLessThanOrEqual(390)
        }

        expect(new Set(boxes.map((box) => Math.round(box.y))).size).toBe(1)
        const footer = await settings.locator('.settings-actions').boundingBox()
        expect(footer).toBeTruthy()
        expect(footer!.height).toBeLessThanOrEqual(80)
      } finally {
        await context.close()
      }
    })
  })

  test('meets 36px targets across phone surfaces', async ({ page }) => {
    const selector =
      'button, input:not([type="checkbox"]):not([type="file"]), select, textarea, [role="menuitem"], [role="tab"], [role="radio"], [role="switch"]'

    const expectMinTargets = async (scope: Locator, label: string) => {
      const targets = scope.locator(selector)
      const count = await targets.count()

      for (let index = 0; index < count; index += 1) {
        const target = targets.nth(index)
        if (!(await target.isVisible())) continue

        const box = await target.boundingBox()
        if (!box) continue

        // Subpixel layout can report 35.9999 for a 36px target.
        expect(Math.min(box.width, box.height), `${label} target ${index}`).toBeGreaterThanOrEqual(
          35.5,
        )
      }
    }

    await page.goto('/')
    await page.getByTestId('sample-card').click()
    await page.getByTestId('workspace-view').waitFor()

    await expectMinTargets(page.getByTestId('topbar'), 'topbar')
    await expectMinTargets(page.locator('#main-content'), 'reader')

    await page.getByRole('button', { name: /^Furigana:/ }).click()
    await expect(page.getByTestId('furigana-menu')).toBeVisible()
    await expectMinTargets(page.getByTestId('furigana-menu'), 'furigana')
    await page.keyboard.press('Escape')

    await page.locator('[data-chunk]').nth(1).click()
    await expect(page.getByTestId('sidebar-panel')).toBeVisible()
    await expectMinTargets(page.getByTestId('sidebar-panel'), 'sheet')

    await page.getByRole('button', { name: 'Toggle history' }).click()
    await expect(page.getByTestId('history-panel')).toBeVisible()
    await expectMinTargets(page.getByTestId('history-panel'), 'history')

    await page.locator('.history-menu-trigger').first().click()
    await expect(page.getByRole('menu')).toBeVisible()
    await expectMinTargets(page.getByRole('menu'), 'history menu')
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')

    await page.getByTestId('settings-toggle').click()
    await expect(page.getByTestId('ai-settings')).toBeVisible()
    await expectMinTargets(page.getByTestId('ai-settings'), 'settings')

    await page.getByTestId('settings-tab-data').click()
    await expect(page.getByTestId('data-panel')).toBeVisible()
    await expectMinTargets(page.getByTestId('ai-settings'), 'data')

    const backup = {
      version: 1,
      app: 'bunkai',
      exportedAt: '2026-12-10T09:30:00.000Z',
      sessions: [
        {
          id: 'target-check',
          sentence: 'これはペンです。',
          reading: 'これはぺんです',
          natural: 'This is a pen.',
          raw: 'this is a pen',
          chunks: [
            {
              n: 1,
              jp: 'これはペンです。',
              kana: 'これはぺんです',
              gloss: 'this is a pen',
              role: 'sentence',
              color: 1,
              note: '',
              construction: [],
              examples: [],
            },
          ],
          sentenceNote: [],
          createdAt: '2026-11-22T10:00:00.000Z',
          source: 'manual',
        },
      ],
    }
    await page.getByTestId('backup-file-input').setInputFiles({
      name: 'bunkai-sessions-2026-12-10.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(backup)),
    })
    await expect(page.getByTestId('data-file')).toBeVisible()
    await expectMinTargets(page.getByTestId('ai-settings'), 'data file')
  })
})
