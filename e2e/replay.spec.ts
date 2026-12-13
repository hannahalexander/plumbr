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

// The quote and its cards, on the recorded call 05.
const card = (page: Page, name: string) => page.getByRole('article', { name: new RegExp(name) })
const line = (page: Page, name: string) => page.getByRole('listitem', { name })
const approveButton = (page: Page) => page.getByRole('button', { name: /^Approve \+ send/ })
const confirmationRegion = (page: Page) => page.getByRole('region', { name: 'Confirmation text' })
const tap = (page: Page, name: string, choice: string | RegExp) =>
  card(page, name).getByRole('button', { name: choice }).click()

async function replayed(page: Page) {
  await page.clock.install()
  await page.goto('/')
  await playCall(page)
}

test('matches and reasons appear, and nothing uncertain is guessed', async ({ page }) => {
  await replayed(page)
  const pex = line(page, 'PEX-A TUBING 3/4 X 100FT WHITE')
  await expect(pex.getByLabel('Flagged')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Quote' })).toContainText('Total: $0.00')
  await expect(line(page, '1 1/4 ball valve')).toContainText('Not stocked: we carry no "1 1/4 ball valve".')
  await expect(line(page, 'PVC DWV SANITARY TEE HXHXH 2')).toContainText('qty?')
  await expect(line(page, 'PVC DWV SANITARY TEE HXHXH 2').getByLabel('Flagged')).toBeVisible()
  await expect(line(page, '1/2 90s')).toContainText('8 x')
  await expect(page.getByRole('article')).toHaveCount(4)
  await expect(card(page, 'white or black').getByRole('button', { name: 'White (PVC) (heard)' })).toBeVisible()
  await expect(card(page, 'Check by hand')).toContainText('same as last time for the Henderson job')
  await expect(approveButton(page)).toBeDisabled()

  await tap(page, 'connecting the 3/4', 'They have connectors')
  await expect(pex).toContainText('1 x')
  await expect(pex).toContainText('You asked for "50 feet"; it comes in 100 ft lengths.')
  // The material is not repeated when the part name already says it.
  await expect(pex).toContainText('3/4" PEX tubing from our catalog.')
  await expect(pex).not.toContainText('PEX PEX')

  await tap(page, 'white or black', /^White/)
  await expect(line(page, 'PVC CEMENT MED BODY CLEAR 8OZ')).toContainText('qty?')
  await expect(line(page, 'PRIMER PURPLE 8OZ')).toContainText('PVC cement needs primer.')
  await expect(line(page, 'ALL PURPOSE CEMENT ABS/PVC/CPVC 8OZ')).toHaveCount(0)
  await expect(line(page, 'PVC DWV SANITARY TEE HXHXH 2')).toContainText('You said "2-inch", "White", "tees"')
})

test('resolving the elbows card, approving, and seeing the confirmation', async ({ page }) => {
  await replayed(page)
  const elbows = card(page, 'copper sweat or SharkBite')
  await expect(elbows).toContainText('CU-90-050')
  await elbows.getByRole('button', { name: /SB-U248LF/ }).click()
  await expect(elbows).toHaveCount(0)
  await expect(line(page, 'PUSH 90 ELBOW 1/2')).toContainText('$91.20')

  await tap(page, 'white or black', /^White/)
  await tap(page, 'connecting the 3/4', 'They have connectors')
  await expect(approveButton(page)).toBeDisabled()
  await tap(page, 'Check by hand', 'Checked by hand')
  await approveButton(page).click()

  const sent = confirmationRegion(page)
  await expect(sent).toContainText('8 x PUSH 90 ELBOW 1/2 (SB-U248LF) $91.20')
  await expect(sent).toContainText('1 x PEX-A TUBING 3/4 X 100FT WHITE (PEXA-075-W100) $89.00')
  await expect(sent).toContainText('Total: $180.20')
  await expect(sent).toContainText('How many of PVC DWV SANITARY TEE HXHXH 2?')
  await expect(sent).toContainText(`We don't stock this: "a 1 1/4 ball valve".`)
  await expect(sent).toContainText('Not on this quote: "same as last time for the Henderson job"')
})

test('one open card keeps Approve disabled and its line out of the total', async ({ page }) => {
  await replayed(page)
  await tap(page, 'white or black', /^White/)
  await tap(page, 'connecting the 3/4', 'They have connectors')
  await tap(page, 'Check by hand', 'Checked by hand')

  await expect(approveButton(page)).toBeDisabled()
  await expect(page.getByRole('region', { name: 'Quote' })).toContainText('Total: $89.00')
  await expect(line(page, '1/2 90s').getByLabel('Flagged')).toBeVisible()
})

test('black drain means no PVC fittings go out', async ({ page }) => {
  await replayed(page)
  await tap(page, 'white or black', 'Black (ABS)')
  await expect(line(page, 'PVC DWV SANITARY TEE HXHXH 2')).toHaveCount(0)
  await expect(line(page, '2-inch tees')).toContainText('Not stocked')
  await expect(line(page, 'ALL PURPOSE CEMENT ABS/PVC/CPVC 8OZ')).toContainText('qty?')
})

test('a card moved to the text is asked there and never confirmed', async ({ page }) => {
  await replayed(page)
  const elbows = card(page, 'copper sweat or SharkBite')
  await elbows.getByRole('button', { name: 'Move to text' }).click()
  await expect(elbows).toHaveCount(0)
  await expect(line(page, '1/2 90s').getByLabel('Flagged')).toBeVisible()
  await tap(page, 'white or black', /^White/)
  await tap(page, 'connecting the 3/4', 'They have connectors')
  await expect(approveButton(page)).toBeDisabled()
  await tap(page, 'Check by hand', 'Checked by hand')
  await approveButton(page).click()

  const sent = confirmationRegion(page)
  await expect(sent).toContainText('Those half-inch 90s, copper sweat or SharkBite?')
  await expect(sent).toContainText('How many of PVC DWV SANITARY TEE HXHXH 2?')
  await expect(sent).toContainText('Total: $89.00')
  await expect(sent).not.toContainText('SB-U248LF')
  await expect(sent).not.toContainText('CU-90-050')
})

test('a PEX card moved to the text keeps the tubing out of the total', async ({ page }) => {
  await replayed(page)
  await tap(page, 'copper sweat or SharkBite', /SB-U248LF/)
  await tap(page, 'white or black', /^White/)
  await tap(page, 'connecting the 3/4', 'Move to text')
  await tap(page, 'Check by hand', 'Checked by hand')
  await expect(line(page, 'PEX-A TUBING 3/4 X 100FT WHITE').getByLabel('Flagged')).toBeVisible()
  await approveButton(page).click()

  const sent = confirmationRegion(page)
  await expect(sent).toContainText('How are you connecting the 3/4?')
  await expect(sent).toContainText('Total: $91.20')
  await expect(sent).not.toContainText('PEXA-075-W100')
})

test('adding the 3/4 inch fitting prices the tubing and asks how many fittings', async ({ page }) => {
  await replayed(page)
  await tap(page, 'copper sweat or SharkBite', /SB-U248LF/)
  await tap(page, 'white or black', /^White/)
  await tap(page, 'connecting the 3/4', /SB-U256LF/)
  await tap(page, 'Check by hand', 'Checked by hand')
  await expect(line(page, 'PUSH 90 ELBOW 3/4')).toContainText('qty?')
  await approveButton(page).click()

  const sent = confirmationRegion(page)
  await expect(sent).toContainText('1 x PEX-A TUBING 3/4 X 100FT WHITE (PEXA-075-W100) $89.00')
  await expect(sent).toContainText('How many of PUSH 90 ELBOW 3/4?')
  await expect(sent).toContainText('Total: $180.20')
})

test('an unrecognized part gets its own card and never a product', async ({ page }) => {
  // Call 05 has no such part, so this test alone adds an invented one to the last turn.
  await page.route('**/05_the_hard_one.transcript.json*', async (route) => {
    const response = await route.fetch()
    const body = await response.text()
    expect(body).toContain('Sounds good, thanks.')
    await route.fulfill({ response, body: body.replace('Sounds good, thanks.', 'And a flapper.') })
  })
  await page.route('**/api/gemini', async (route) => {
    const prompt: string = route.request().postDataJSON().contents[0].parts[0].text
    const heard = (raw: string) => ({ raw, status: 'heard' })
    const flapper = { id: null, quote: 'a flapper', part: heard('flapper'), size: null, material: null, quantity: heard('a') }
    const output = { items: prompt.endsWith('And a flapper.') ? [flapper] : [], notes: [] }
    await route.fulfill({ json: { candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(output) }] } }] } })
  })
  await page.clock.install()
  await page.goto('/?live')
  await playCall(page)

  const unknown = card(page, 'What did you need with "flapper"')
  await expect(unknown).toContainText('I could not match this to anything in the catalog.')
  await expect(unknown.getByRole('button')).toHaveText(['Checked by hand', 'Move to text'])
  await expect(line(page, 'flapper').getByLabel('Flagged')).toBeVisible()
})

test('the whole call fits a 1440x900 screen without page scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.clock.install({ time: 0 })
  await page.goto('/')
  await page.clock.pauseAt(1000)
  await page.getByRole('button', { name: 'Replay call' }).click()

  // Nothing may overflow: not the page, and not either column. Only the transcript box scrolls.
  const overflow = () =>
    page.evaluate(() =>
      [document.documentElement, ...document.querySelectorAll('.column')].map((el) => Math.max(0, el.scrollHeight - el.clientHeight)),
    )
  const done = page.getByText('Call ended')
  for (let i = 0; i < 200 && !(await done.isVisible()); i++) {
    await page.clock.runFor(500)
    expect(await overflow()).toEqual([0, 0, 0])
  }
  await expect(done).toBeVisible()
  await expect(page.getByRole('button', { name: /^Approve \+ send/ })).toBeInViewport({ ratio: 1 })
  // The newest line stays in view inside the transcript box.
  await expect(page.getByTestId('transcript').getByRole('listitem').last()).toBeInViewport({ ratio: 1 })

  // In a shorter window the transcript box has to scroll, and it stays on the newest line.
  await page.setViewportSize({ width: 1440, height: 450 })
  await expect(page.getByTestId('transcript').getByRole('listitem').last()).toBeInViewport({ ratio: 1 })
  await expect(page.getByTestId('transcript').getByRole('listitem').first()).not.toBeInViewport()
  await page.setViewportSize({ width: 1440, height: 900 })

  // The cards sit two abreast, left of the transcript.
  const [first, second] = await Promise.all([0, 1].map((i) => page.getByRole('article').nth(i).boundingBox()))
  const transcript = await page.getByTestId('transcript').boundingBox()
  expect(second?.y).toBe(first?.y)
  expect(second?.x).toBeGreaterThan(first?.x ?? 0)
  expect(transcript?.x).toBeGreaterThan(second?.x ?? 0)
})
