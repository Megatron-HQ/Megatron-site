import assert from 'node:assert/strict'
import {
  waitForFocus,
  focusForTooltip,
  expectRowCount
} from './interactions.mjs'

export async function simulateInventoryChange(page, action) {
  await page.evaluate(
    (change) =>
      new Promise((resolve, reject) => {
        const frame = document.querySelector('[data-preview-frame]')
        const timeout = setTimeout(() => {
          window.removeEventListener('message', receive)
          reject(new Error('Sample inventory change did not finish.'))
        }, 10000)
        function receive(event) {
          if (
            event.source !== frame.contentWindow ||
            event.origin !== location.origin ||
            event.data?.type !== 'megatron-preview:inventory-finished'
          )
            return
          clearTimeout(timeout)
          window.removeEventListener('message', receive)
          resolve()
        }
        window.addEventListener('message', receive)
        frame.contentWindow.postMessage(
          { type: 'megatron-preview:inventory-change', action: change },
          location.origin
        )
      }),
    action
  )
}

const ESCAPE_ATTEMPTS = 3
const ESCAPE_SETTLE_MS = 1500

// Since Megatron 0.2.0 a tooltip fades out, so it can still be the topmost
// dismissable layer when Escape arrives; Radix then closes the tooltip first.
// Escape is pressed until the dialog closes, never more than three times.
export async function dismissWithEscape(page, dialog) {
  for (let attempt = 1; attempt <= ESCAPE_ATTEMPTS; attempt++) {
    await page.keyboard.press('Escape')
    try {
      await dialog.waitFor({ state: 'hidden', timeout: ESCAPE_SETTLE_MS })
      return
    } catch (error) {
      if (attempt === ESCAPE_ATTEMPTS) throw error
    }
  }
}

export function previewFrame(page) {
  return page.frameLocator('[data-preview-frame]')
}

export async function preparePreview(page) {
  await page.locator('[data-preview-host][data-ready="true"]').waitFor()
  assert.equal(
    await page.locator('[data-preview-frame]').count(),
    1,
    'The product stage must embed the actual app renderer.'
  )
  const app = previewFrame(page)
  await app
    .getByRole('button', { name: 'Search skills', exact: false })
    .waitFor()
  await app.locator('body').evaluate(() => document.fonts.ready)
  await page.locator('[data-analytics-deck][data-stats="ready"]').waitFor()
  return app
}

export async function openSkill(app, name = 'code-review') {
  await app.getByRole('button', { name: 'Search skills', exact: false }).click()
  await app
    .getByPlaceholder('Search skills, plugins, MCP servers, projects...')
    .fill(name)
  await app.getByRole('option').filter({ hasText: name }).first().waitFor()
  await app
    .getByPlaceholder('Search skills, plugins, MCP servers, projects...')
    .press('Enter')
  await app.getByRole('button', { name: 'View files', exact: true }).waitFor()
}

export async function selectPanel(app, name, { measure = true } = {}) {
  await app.getByRole('button', { name: 'Usage', exact: true }).click()
  await app
    .getByRole('navigation', { name: 'Usage panels' })
    .getByRole('button', { name, exact: true })
    .click()
  await app.locator('header').getByText(name, { exact: true }).waitFor()
  if (name === 'Resident tax' && measure) await measureResidentTax(app)
}

export async function measureResidentTax(app) {
  const run = app.getByRole('button', { name: 'Run /context', exact: true })
  const refresh = app.getByRole('button', { name: 'Refresh', exact: true })
  await run.or(refresh).first().waitFor()
  if (await run.isVisible()) {
    assert.equal(await refresh.isVisible(), false)
    await run.press('Enter')
  }
}

export async function openResidentCategory(app, name) {
  await selectPanel(app, 'Resident tax')
  const trigger = app
    .getByRole('button', { name: new RegExp(`^${name} `) })
    .first()
  await trigger.click()
  await app.getByRole('dialog').getByRole('heading').waitFor()
  return trigger
}

async function verifyResidentContext(page, app) {
  await selectPanel(app, 'Resident tax', { measure: false })
  await app.getByRole('button', { name: 'Run /context', exact: true }).waitFor()
  assert.equal(
    await app.getByText('Global baseline', { exact: true }).count(),
    0
  )
  await measureResidentTax(app)
  await app.getByText('Global baseline', { exact: true }).waitFor()
  await app.getByText('Deferred, not loaded', { exact: true }).waitFor()
  assert.equal(await app.getByRole('img', { name: /deferred/i }).count(), 0)
  await app.getByRole('button', { name: 'Refresh', exact: true }).click()
  assert.equal(
    await app
      .getByRole('button', { name: 'Measuring…', exact: true })
      .isDisabled(),
    true
  )
  await app.getByRole('button', { name: 'Refresh', exact: true }).waitFor()
  for (const [category, expected] of [
    ['Skills', 'sample-design'],
    ['Custom agents', 'sample:architect'],
    ['Memory files', /CLAUDE\.md/],
    ['MCP tools', 'mcp__sample_browser__navigate'],
    ['System prompt', 'System blocks'],
    ['System tools', 'Tools'],
    ['Messages', 'Sample SessionStart'],
    ['MCP server instructions', 'sample_docs']
  ]) {
    const trigger = await openResidentCategory(app, category)
    const dialog = app.getByRole('dialog')
    await dialog
      .getByText(expected, { exact: typeof expected === 'string' })
      .first()
      .waitFor()
    if (category === 'System prompt') {
      await dialog.locator('summary').first().click()
      await dialog
        .getByText(/Synthetic system instructions/)
        .last()
        .waitFor()
      await dialog
        .getByRole('radio', { name: 'Cache breakpoints', exact: true })
        .click()
      await dialog.getByText('system[1]', { exact: true }).waitFor()
      await dialog.getByRole('radio', { name: 'Tools', exact: true }).click()
      await dialog.locator('summary').first().click()
      await dialog.locator('details[open] pre').waitFor()
    }
    await dialog.getByRole('button', { name: 'Close', exact: true }).focus()
    await dismissWithEscape(page, dialog)
    await waitForFocus(trigger)
  }
}

export async function openSettings(app, pane) {
  await app.getByRole('button', { name: 'Settings', exact: true }).click()
  const settings = app.getByRole('dialog', { name: 'Settings', exact: true })
  await settings.waitFor()
  if (pane)
    await settings
      .getByRole('tab', { name: new RegExp(`^${pane}(?: · |$)`) })
      .press('Enter')
  return settings
}

export async function verifyPreview(page) {
  // Exercise startup from navigation commit while the preview can still be mounting.
  await page.reload({ waitUntil: 'commit' })
  const app = await preparePreview(page)
  await expectRowCount(app.locator('tbody tr'), 20)
  assert.equal(await sheetLeft(app), 56 + 220)
  await verifySkillUseSources(app)
  await app.getByRole('button', { name: 'Tokens', exact: true }).click()
  await app.locator('tbody tr').first().focus()
  await page.keyboard.press('ArrowDown')
  await waitForFocus(app.locator('tbody tr').nth(1))
  await page.keyboard.press('Enter')
  await app.getByRole('button', { name: 'View files', exact: true }).waitFor()
  await app.getByRole('button', { name: 'Back to skills', exact: true }).click()
  await openSkill(app)
  await app.getByRole('button', { name: 'View files', exact: true }).click()
  await app.getByRole('tree', { name: 'Skill files' }).waitFor()
  await app.getByLabel('Filter skill files').fill('checklist')
  await app.getByRole('treeitem').filter({ hasText: 'checklist.md' }).click()
  await app.getByRole('heading', { name: 'Review checklist' }).waitFor()
  await app.getByRole('link', { name: 'SKILL.md', exact: true }).click()
  await app
    .getByRole('heading', { name: 'code-review', exact: true, level: 1 })
    .waitFor()
  const divider = app.getByRole('separator', { name: 'Resize file tree' })
  await divider.focus()
  await page.keyboard.press('ArrowRight')
  assert.equal(await divider.getAttribute('aria-valuenow'), '256')
  await app.getByLabel('Filter skill files').fill('large-report')
  await app
    .getByRole('treeitem')
    .filter({ hasText: 'large-report.json' })
    .click()
  await app.getByText('File too large to preview.', { exact: true }).waitFor()
  await app
    .getByRole('button', { name: 'Back to skill details', exact: true })
    .click()
  await app
    .getByRole('button', { name: /invocations?$/ })
    .first()
    .click()
  await app.getByRole('dialog').waitFor()
  await app.getByLabel('Search activity').fill('review')
  await app.getByRole('radio', { name: 'Auto', exact: true }).click()
  await app.getByRole('button', { name: 'Close', exact: true }).click()
  await app.getByRole('button', { name: 'Settings', exact: true }).click()
  await app.getByRole('radio', { name: 'Dark', exact: true }).click()
  assert.equal(await app.locator('html').getAttribute('class'), 'dark')
  await app.getByRole('radio', { name: 'Light', exact: true }).click()
  await app
    .getByRole('tab', { name: 'Claude Code', exact: true })
    .press('Enter')
  await app.getByRole('button', { name: 'Rescan now', exact: true }).click()
  await app
    .getByRole('status')
    .filter({ hasText: 'Scanning Claude Code data…' })
    .waitFor()
  assert.equal(
    await app
      .getByRole('button', { name: 'Rescanning…', exact: true })
      .isDisabled(),
    true
  )
  await app.getByText('Scan complete.', { exact: true }).waitFor()
  await app.getByRole('button', { name: 'Close', exact: true }).click()

  await app.getByRole('button', { name: 'Plugins', exact: true }).click()
  await app.locator('tbody tr').filter({ hasText: 'commit' }).click()
  await app.getByRole('button', { name: 'Disable', exact: true }).click()
  await app.getByRole('button', { name: 'Enable', exact: true }).waitFor()
  await app.getByRole('button', { name: 'Uninstall', exact: true }).click()
  await app
    .getByRole('dialog')
    .getByRole('button', { name: 'Cancel', exact: true })
    .click()
  assert.equal(
    await app.getByRole('button', { name: 'Uninstall', exact: true }).count(),
    1
  )

  await verifyUsageHistory(page, app)
  await selectPanel(app, 'Activity')
  const activeDay = app.locator('button[aria-haspopup="dialog"]:visible').last()
  await activeDay.click()
  await app
    .getByRole('dialog')
    .getByText(/Activity details/)
    .waitFor()
  await page.keyboard.press('Escape')
  await waitForFocus(activeDay)
  await app.getByRole('radio', { name: '24 hours', exact: true }).click()
  await selectPanel(app, 'Cost')
  assert.equal(
    await app
      .getByRole('radio', { name: '30 days', exact: true })
      .getAttribute('aria-checked'),
    'true'
  )
  await app.getByRole('radio', { name: '24 hours', exact: true }).click()
  const pricedHour = app
    .locator('button[aria-haspopup="dialog"]:visible')
    .first()
  await pricedHour.click()
  await app
    .getByRole('dialog')
    .getByText(/Cost details/)
    .waitFor()
  await page.keyboard.press('Escape')
  await waitForFocus(pricedHour)
  await selectPanel(app, 'Models')
  const effort = app.locator('tbody button[aria-pressed]').first()
  await effort.click()
  assert.equal(await effort.getAttribute('aria-pressed'), 'true')
  await page.keyboard.press('Escape')
  assert.equal(await effort.getAttribute('aria-pressed'), 'false')
  await selectPanel(app, 'Skills')
  await app
    .getByRole('button', { name: 'Open code-review detail', exact: true })
    .first()
    .click()
  await app.getByRole('button', { name: 'Back to skills', exact: true }).click()
  await app.locator('header').getByText('Skills', { exact: true }).waitFor()
  await app
    .getByRole('button', { name: /skill invocations/ })
    .first()
    .click()
  await app.getByRole('dialog').getByLabel('Search invocations').waitFor()
  await app.getByRole('button', { name: 'Close', exact: true }).click()
  await verifyResidentContext(page, app)

  await page.getByRole('button', { name: 'Reset sample', exact: true }).click()
  await app
    .getByRole('button', { name: 'Search skills', exact: false })
    .waitFor()
  await expectRowCount(app.locator('tbody tr'), 20)
  await page
    .getByRole('button', { name: 'Expand preview', exact: true })
    .click()
  assert.equal(
    await page.locator('[data-preview-host]').getAttribute('data-expanded'),
    'true'
  )
  const expandedGeometry = await page
    .locator('.preview-viewport')
    .evaluate((element) => ({
      height: element.clientHeight,
      windowHeight: innerHeight
    }))
  assert.ok(
    expandedGeometry.height >= expandedGeometry.windowHeight * 0.6,
    'Expansion must use the available viewport height.'
  )
  await app.getByRole('button', { name: 'Settings', exact: true }).click()
  await page.keyboard.press('Escape')
  assert.equal(
    await page.locator('[data-preview-host]').getAttribute('data-expanded'),
    'true',
    'Escape must close an app dialog before the expanded preview.'
  )
  await app.getByRole('button', { name: 'All Skills', exact: true }).focus()
  await page.keyboard.press('Escape')
  await page.locator('[data-preview-host][data-expanded="false"]').waitFor()
  assert.equal(
    await page.locator('[data-preview-host]').getAttribute('data-expanded'),
    'false'
  )
  await waitForFocus(
    page.getByRole('button', { name: 'Expand preview', exact: true })
  )
}

function usesCell(app, skillName) {
  return app
    .locator('tbody tr')
    .filter({ hasText: skillName })
    .first()
    .locator('td')
    .last()
    .locator('span')
}

// Megatron's own count, else Claude Code's counter in italics, else "None".
async function verifySkillUseSources(app) {
  const counter = usesCell(app, 'release-check')
  assert.equal(await counter.textContent(), '14')
  assert.match(await counter.getAttribute('class'), /\bitalic\b/)
  assert.match(
    await counter.getAttribute('title'),
    /^From Claude Code's own counter, last on .+ no record of a use/
  )
  const none = usesCell(app, 'legacy-deploy')
  assert.equal(await none.textContent(), 'None')
  assert.match(await none.getAttribute('title'), /^No uses since /)
  const own = usesCell(app, 'grill-me')
  assert.doesNotMatch(await own.getAttribute('class'), /\bitalic\b/)
  assert.equal(await own.getAttribute('title'), null)

  await openSkill(app, 'release-check')
  await app
    .getByTitle(/, from Claude Code's own counter$/)
    .first()
    .waitFor()
  await app.getByRole('button', { name: 'Back to skills', exact: true }).click()
  await app.getByRole('button', { name: 'All Skills', exact: true }).click()
  await expectRowCount(app.locator('tbody tr'), 20)
}

function sheetLeft(app) {
  return app
    .locator('main')
    .evaluate((sheet) => sheet.getBoundingClientRect().left)
}

export async function verifySidebar(page, app, shortcut = 'Control+b') {
  const rail = app.getByRole('navigation', { name: 'Main navigation' })
  const skills = rail.getByRole('button', { name: 'Skills', exact: true })
  const plugins = rail.getByRole('button', { name: 'Plugins', exact: true })
  const usage = rail.getByRole('button', { name: 'Usage', exact: true })
  const collapse = app.getByRole('button', {
    name: 'Collapse sidebar',
    exact: true
  })
  const pin = app
    .getByRole('button', { name: 'Pin sidebar', exact: true })
    .first()
  const allSkills = app.getByRole('button', { name: 'All Skills', exact: true })
  const allPlugins = app.getByRole('button', {
    name: 'All Plugins',
    exact: true
  })
  const usagePanels = app.getByRole('navigation', { name: 'Usage panels' })
  await skills.click()
  await collapse.waitFor({ timeout: 4000 })
  assert.equal(await sheetLeft(app), 56 + 220)
  if (shortcut === 'Meta+b') {
    await collapse.press(shortcut)
    await waitForFocus(pin)
    await pin.press(shortcut)
    await waitForFocus(collapse)
    return
  }

  await collapse.press(shortcut)
  await waitForFocus(pin)
  assert.equal(await sheetLeft(app), 56)
  await pin.press(shortcut)
  await waitForFocus(collapse)
  assert.equal(await sheetLeft(app), 56 + 220)
  await collapse.press(shortcut)
  await waitForFocus(pin)
  assert.equal(await allSkills.count(), 0, 'Collapsed filters are inert.')
  await plugins.focus()
  assert.equal(
    await allPlugins.count(),
    0,
    'Keyboard focus keeps the sidebar collapsed.'
  )

  // Collapsing with the pointer in the rail requires leaving it before a peek.
  await page.mouse.move(0, 0)
  await plugins.hover()
  await allPlugins.waitFor()
  assert.equal(
    await sheetLeft(app),
    56 + 220,
    'A peek makes room for the sidebar.'
  )
  assert.equal(await skills.getAttribute('aria-current'), 'page')
  await usage.hover()
  const cost = usagePanels.getByRole('button', { name: 'Cost', exact: true })
  await cost.waitFor()
  assert.equal(await skills.getAttribute('aria-current'), 'page')
  await cost.press('Escape')
  await usagePanels.waitFor({ state: 'hidden' })
  await waitForFocus(pin)
  assert.equal(await sheetLeft(app), 56)

  await page.mouse.move(0, 0)
  await usage.hover()
  await cost.click()
  await app.locator('header').getByText('Cost', { exact: true }).waitFor()
  assert.equal(await usage.getAttribute('aria-current'), 'page')
  await page
    .getByRole('button', { name: 'Expand preview', exact: true })
    .click()
  await pin.waitFor()
  await page.getByRole('button', { name: 'Close preview', exact: true }).click()
  await pin.waitFor()
  await page.getByRole('button', { name: 'Reset sample', exact: true }).click()
  await collapse.waitFor()
  await allSkills.waitFor()
}

export async function verifyUsageHistory(page, app) {
  await selectPanel(app, 'Tokens')
  const tokenTotalLabel = app.getByText('Total tokens processed · estimated', {
    exact: true
  })
  await tokenTotalLabel.waitFor()
  const total = tokenTotalLabel.locator('..').locator('.text-usage-stat')
  const tokenValue = total.locator('[tabindex="0"][aria-label$=" tokens"]')
  const exactLabel = await tokenValue.getAttribute('aria-label')
  assert.match(exactLabel, /^[\d,]+ tokens$/)
  assert.match(await tokenValue.textContent(), /[KMB]/)
  await focusForTooltip(tokenValue)
  await app
    .getByRole('tooltip')
    .getByText(exactLabel.replace(' tokens', ' exact tokens'), { exact: true })
    .waitFor()
  await tokenValue.press('Escape')
  const monthlyTotal = await total.textContent()
  await app.getByRole('radio', { name: '24 hours', exact: true }).click()
  assert.notEqual(await total.textContent(), monthlyTotal)
  assert.equal(
    await app
      .getByRole('button', { name: /estimated tokens|No recorded token data/ })
      .count(),
    24
  )
  await app.getByRole('radio', { name: '7 days', exact: true }).click()
  const weeklyTotal = await total.textContent()
  await selectPanel(app, 'Activity')
  await app.getByRole('radio', { name: '24 hours', exact: true }).click()
  assert.equal(
    await app
      .getByRole('navigation', { name: 'Contribution year', exact: true })
      .count(),
    0
  )
  await selectPanel(app, 'History')
  assert.equal(
    await app
      .getByRole('radiogroup', { name: 'Activity window', exact: true })
      .count(),
    0
  )
  const years = app.getByRole('navigation', {
    name: 'Contribution year',
    exact: true
  })
  await years.getByRole('button', { name: '2024', exact: true }).click()
  const calendar = app.getByRole('group', {
    name: 'Daily activity calendar for 2024',
    exact: true
  })
  await calendar.waitFor()
  assert.equal(
    await app
      .locator('header')
      .locator('nav[aria-label="Contribution year"]')
      .count(),
    1
  )
  await verifyHistoryYearReview(page, app, 2024)
  const tokenOnlyDay = calendar.getByRole('button', {
    name: /^(?:July 1, 2024|1 July 2024) · Prompt history unavailable$/
  })
  assert.equal(
    await tokenOnlyDay.evaluate(
      (button) => getComputedStyle(button).borderTopStyle
    ),
    'dashed'
  )
  assert.equal(await tokenOnlyDay.getAttribute('aria-haspopup'), 'dialog')
  await focusForTooltip(tokenOnlyDay)
  await app
    .getByRole('tooltip')
    .getByText('162,200 exact tokens', { exact: true })
    .waitFor()
  await tokenOnlyDay.click()
  await app
    .getByRole('dialog')
    .getByText(/Prompt history is unavailable for this day/)
    .waitFor()
  await app
    .getByRole('dialog')
    .getByText(/estimated tokens processed/)
    .waitFor()
  await dismissWithEscape(page, app.getByRole('dialog'))
  assert.equal(await calendar.locator('button').count(), 366)
  assert.ok(
    (await calendar.locator('button[aria-disabled="true"]').count()) > 0
  )
  const day = calendar.locator('button[aria-haspopup="dialog"]').last()
  await day.focus()
  await page.keyboard.press('ArrowUp')
  assert.equal(
    await day.evaluate((button) => button === document.activeElement),
    false
  )
  await day.click()
  await app
    .getByRole('dialog')
    .getByText(/Activity details/)
    .waitFor()
  await app
    .getByRole('dialog')
    .getByText(/estimated tokens processed/)
    .waitFor()
  await dismissWithEscape(page, app.getByRole('dialog'))
  await waitForFocus(day)
  await selectPanel(app, 'Activity')
  assert.equal(
    await app
      .getByRole('radio', { name: '24 hours', exact: true })
      .getAttribute('aria-checked'),
    'true'
  )
  await app.getByRole('radio', { name: '7 days', exact: true }).click()
  await selectPanel(app, 'History')
  assert.equal(
    await years
      .getByRole('button', { name: '2024', exact: true })
      .getAttribute('aria-current'),
    'date'
  )
  await years.getByRole('button', { name: '2026', exact: true }).click()
  await selectPanel(app, 'Tokens')
  assert.equal(
    await app
      .getByRole('radio', { name: '7 days', exact: true })
      .getAttribute('aria-checked'),
    'true'
  )
  assert.equal(await total.textContent(), weeklyTotal)
}

async function verifyHistoryYearReview(page, app, year) {
  const expected = await app
    .locator('body')
    .evaluate(async (_, selectedYear) => {
      const calendar = await window.api.getUsageCalendar(selectedYear)
      return [
        calendar.activeDays.toLocaleString(),
        calendar.summary.longestStreak.days.toLocaleString(),
        calendar.summary.busiestDay.count.toLocaleString(),
        calendar.summary.promptsPerActiveDay.toLocaleString(undefined, {
          maximumFractionDigits: 1
        })
      ]
    }, year)
  const summary = app.getByRole('group', {
    name: 'Annual summary',
    exact: true
  })
  assert.deepEqual(
    await summary.locator('.text-usage-stat').allTextContents(),
    expected
  )
  const busiest = summary.getByRole('button', { name: /^Busiest day:/ })
  await busiest.focus()
  await busiest.press('Enter')
  await app
    .getByRole('dialog')
    .getByText(/Activity details/)
    .waitFor()
  await dismissWithEscape(page, app.getByRole('dialog'))
  await waitForFocus(busiest)

  const timeline = app.getByRole('region', {
    name: 'Project timeline',
    exact: true
  })
  assert.equal(await timeline.locator('tbody tr').count(), 8)
  const expand = timeline.getByRole('button', { name: /more projects/ })
  await expand.click()
  // 13 sample projects, five of them Claude app chats folded into one row.
  assert.equal(await timeline.locator('tbody tr').count(), 9)
  const cell = timeline.getByRole('img').first()
  assert.equal(
    await cell.evaluate((element) => getComputedStyle(element).borderTopStyle),
    'dashed'
  )
  await focusForTooltip(cell)
  await app
    .getByRole('tooltip')
    .getByText('Unavailable', { exact: true })
    .waitFor()
  await cell.press('ArrowRight')
  assert.equal(
    await cell.evaluate((element) => element === document.activeElement),
    false
  )
  await page.keyboard.press('ArrowDown')
  await waitForFocus(
    timeline.locator('tbody tr').nth(1).locator('[role="img"]').nth(1)
  )
  const activeMonth = timeline
    .getByRole('img', { name: /Jul 2024.*recorded prompts/ })
    .first()
  await focusForTooltip(activeMonth)
  await app
    .getByRole('tooltip')
    .getByText(/of this month’s prompts/)
    .waitFor()
  assert.match(await activeMonth.getAttribute('aria-label'), /Partial history/)
  await timeline
    .getByRole('button', { name: 'Show fewer', exact: true })
    .click()
  assert.equal(await timeline.locator('tbody tr').count(), 8)
}
