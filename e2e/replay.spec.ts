import { expect, test, type Page } from '@playwright/test'

// Plays the whole call on a fake clock, so the test does not wait out the pauses.
async function playCall(page: Page) {
  await page.getByRole('button', { name: 'Replay call' }).click()
  const done = page.getByText('Call ended')
  for (let i = 0; i < 300 && !(await done.isVisible()); i++) await page.clock.runFor(1000)
  await expect(done).toBeVisible()
}

test('replays call 05 from fixtures without calling Gemini', async ({ page }) => {
  const geminiCalls: string[] = []
  page.on('request', (r) => {
    if (r.url().includes('/api/gemini')) geminiCalls.push(r.url())
  })
  await page.clock.install()
  await page.goto('/')
  await playCall(page)

  await expect(page.getByTestId('transcript')).toContainText('glue for abs')
  await expect(page.getByRole('article', { name: /Check by hand/ })).toContainText('same as last time for the Henderson job')
  // The correction updates the 1/2" elbows in place: one row, two quotes, the new quantity.
  const elbows = page.getByTestId('item').filter({ hasText: 'half dozen' })
  await expect(elbows).toHaveCount(1)
  await expect(elbows).toContainText('“eight”')
  await expect(elbows.getByTestId('quantity')).toHaveText('8')
  await expect(elbows).toHaveAttribute('data-id', 'item-5')
  await expect(elbows.getByTestId('source')).toHaveCount(2)

  // "some 90s" stays a question. "White" is heard, and only a later tap can confirm it.
  const drainElbows = page.locator('[data-testid="item"][data-id="item-2"]')
  await expect(drainElbows.getByTestId('quantity')).toHaveText('unclear')
  await expect(drainElbows.getByTestId('source').first()).toContainText('some 90s')
  // Value columns show only normalized values; the customer's words stay in the last column.
  await expect(drainElbows.locator('td').nth(2)).toHaveText('PVC')
  await expect(drainElbows.locator('td').nth(3)).toHaveText('unclear')
  await expect(drainElbows.getByTestId('material')).toHaveText('PVC')
  await expect(drainElbows.getByTestId('material')).toHaveAttribute('data-status', 'heard')

  const pex = page.getByTestId('item').filter({ hasText: 'PEX tubing' })
  await expect(pex.getByTestId('quantity')).toHaveText('50')
  await expect(pex.getByTestId('unit')).toHaveText('ft')
  await expect(elbows.getByTestId('unit')).toHaveCount(0)
  expect(geminiCalls).toEqual([])
})

test('live mode sends thinking off and rejects values the customer never said', async ({ page }) => {
  const budgets: unknown[] = []
  await page.route('**/api/gemini', async (route) => {
    budgets.push(route.request().postDataJSON().generationConfig.thinkingConfig.thinkingBudget)
    const heard = (raw: string) => ({ raw, status: 'heard' })
    const first = budgets.length === 1
    const output = {
      items: first
        ? [{ id: null, quote: 'some 90s', part: heard('90s'), size: null, material: heard('PVC'), quantity: heard('six') }]
        : [],
      notes: [],
    }
    await route.fulfill({ json: { candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(output) }] } }] } })
  })
  await page.clock.install()
  await page.goto('/?live')
  await playCall(page)

  const item = page.getByTestId('item')
  await expect(item).toHaveCount(1)
  await expect(item.getByTestId('part')).toHaveText('90 elbow')
  await expect(item.getByTestId('material')).toHaveText('unclear')
  await expect(item.getByTestId('quantity')).toHaveText('unclear')
  // The stub returned no note, so this one comes from the plain-code backstop.
  await expect(page.getByRole('article', { name: /Check by hand/ })).toContainText('same as last time for the Henderson job')
  expect(budgets.length).toBeGreaterThan(1)
  expect(new Set(budgets)).toEqual(new Set([0]))
})

test('a failed live call is shown on screen', async ({ page }) => {
  await page.route('**/api/gemini', (route) => route.fulfill({ status: 502, body: '' }))
  await page.clock.install()
  await page.goto('/?live')
  await playCall(page)

  await expect(page.getByRole('alert')).toContainText('Gemini 502')
})

test('full flow: replay, answer the cards, approve once, then replay starts clean', async ({ page }) => {
  const card = (name: RegExp) => page.getByRole('article', { name })
  const approve = page.getByRole('button', { name: /^Approve \+ send/ })
  const replay = page.getByRole('button', { name: 'Replay call' })
  const confirmation = page.getByRole('region', { name: 'Confirmation text' })

  // The clock is paused, so the call moves only when the test moves it.
  await page.clock.install({ time: 0 })
  await page.goto('/')
  await page.clock.pauseAt(1000)
  await expect(approve).toHaveCount(0)
  await replay.click()
  // Play up to the correction, the last thing that changes a card.
  const corrected = page.getByTestId('source').filter({ hasText: '“eight”' })
  for (let i = 0; i < 600 && !(await corrected.isVisible()); i++) await page.clock.runFor(250)
  await expect(corrected).toBeVisible()
  await expect(page.getByRole('article')).toHaveCount(4)

  const drain = card(/white or black/)
  await expect(drain.locator('q').filter({ hasText: /^White$/ })).toHaveCount(1)
  // The only ring we sell for PEX is the 1/2" one. The toilet wax ring is not a PEX ring.
  await expect(card(/connecting the 3\/4/)).toContainText('Our rings: 1/2".')
  await expect(card(/connecting the 3\/4/)).not.toContainText('Standard')
  await expect(page.locator('main')).not.toContainText('flapper')

  await card(/white or black/).getByRole('button', { name: /^White/ }).click()
  await card(/connecting the 3\/4/).getByRole('button', { name: 'They have connectors' }).click()
  await card(/copper sweat or SharkBite/).getByRole('button', { name: /SB-U248LF/ }).click()
  await card(/Check by hand/).getByRole('button', { name: 'Checked by hand' }).click()
  // Every card is answered, but the call is still going.
  await expect(page.getByRole('article')).toHaveCount(0)
  await expect(page.getByText('On the call…')).toBeVisible()
  await expect(approve).toBeDisabled()
  const done = page.getByText('Call ended')
  for (let i = 0; i < 100 && !(await done.isVisible()); i++) await page.clock.runFor(1000)
  await expect(approve).toBeEnabled()
  await approve.click()
  await expect(confirmation).toContainText('8 x PUSH 90 ELBOW 1/2 (SB-U248LF) $91.20')

  await expect(replay).toBeEnabled()
  await replay.click()
  await expect(page.getByText('Listening...')).toBeVisible()
  await expect(page.getByRole('table')).toHaveCount(0)
  await expect(page.getByRole('article')).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Quote' })).toHaveCount(0)
  await expect(confirmation).toHaveCount(0)
  await expect(approve).toHaveCount(0)
  await expect(page.getByTestId('transcript')).not.toContainText('glue for abs')

  // The second run asks everything again: no tap or approval carried over.
  for (let i = 0; i < 300 && !(await done.isVisible()); i++) await page.clock.runFor(1000)
  await expect(page.getByRole('article')).toHaveCount(4)
  await expect(approve).toBeDisabled()
  await expect(confirmation).toHaveCount(0)
})

test('a call that failed part way cannot be approved', async ({ page }) => {
  let calls = 0
  await page.route('**/api/gemini', async (route) => {
    if (++calls > 1) return route.fulfill({ status: 502, body: '' })
    const output = { items: [], notes: [] }
    await route.fulfill({ json: { candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(output) }] } }] } })
  })
  await page.clock.install()
  await page.goto('/?live')
  await playCall(page)

  await expect(page.getByRole('alert')).toContainText('Gemini 502')
  await page.getByRole('article', { name: /Check by hand/ }).getByRole('button', { name: 'Checked by hand' }).click()
  await expect(page.getByRole('button', { name: /^Approve \+ send/ })).toBeDisabled()
})
