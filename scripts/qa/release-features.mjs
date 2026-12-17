import assert from 'node:assert/strict'
import { join } from 'node:path'
import { openSettings, preparePreview, selectPanel } from './preview.mjs'
import { openWhatsNew } from './preview-v030.mjs'
import { waitForFocus } from './interactions.mjs'

// Megatron 0.2.0 additions exercised through the embedded renderer: Settings
// updates and welcome replay, stale-skill markers, plugin contents, folder
// narrowing, and the Resident tax bar scale.
const STALE_TOOLTIP = 'Not run in the last 30 days of recorded sessions.'
const STALE_SKILLS = ['qa-audit', 'data-report', 'security-review']
const RESIDENT_SCALE = 'Bar shows the first 200K of 1M'

async function activate(control) {
  await control.focus()
  await control.press('Enter')
}

async function verifyUpdatesAndWelcome(app, page, directory) {
  const settings = await openSettings(app, 'Updates')
  await settings
    .getByText('Update checks run in installed builds only.', { exact: true })
    .waitFor()
  assert.equal(
    await settings
      .getByRole('button', { name: 'Check now', exact: true })
      .isDisabled(),
    true,
    'The browser preview never checks for updates.'
  )
  const autoCheck = settings.getByRole('switch', {
    name: 'Check for updates automatically',
    exact: true
  })
  assert.equal(await autoCheck.getAttribute('aria-checked'), 'true')
  await activate(autoCheck)
  await page.waitForFunction(
    () =>
      document
        .querySelector('[data-preview-frame]')
        .contentDocument.querySelector('#auto-update-check')
        ?.getAttribute('aria-checked') === 'false'
  )
  await settings.screenshot({ path: join(directory, 'settings-updates.png') })

  await settings.getByRole('tab', { name: 'About', exact: true }).press('Enter')
  await settings.getByText('v0.6.4', { exact: true }).waitFor()
  await activate(
    settings.getByRole('button', { name: 'Show welcome', exact: true })
  )
  const welcome = app.getByRole('dialog', {
    name: 'Welcome to Megatron',
    exact: true
  })
  await welcome.waitFor()
  await activate(welcome.getByRole('button', { name: 'Next', exact: true }))
  await welcome
    .getByText('Here’s what Megatron found', { exact: true })
    .waitFor()
  await welcome.getByText('MCP servers', { exact: true }).waitFor()
  await welcome.screenshot({ path: join(directory, 'welcome-overview.png') })
  await activate(welcome.getByRole('button', { name: 'Next', exact: true }))
  await welcome
    .getByRole('list', { name: 'Folders Claude Code has used', exact: true })
    .waitFor()
  await welcome.screenshot({ path: join(directory, 'welcome-folders.png') })
  await activate(
    welcome.getByRole('button', { name: /^(Open Megatron|Skip for now)$/ })
  )
  await welcome.waitFor({ state: 'hidden' })
}

export async function verifySidebarWhatsNew(page, baseUrl) {
  const url = new URL(baseUrl)
  url.searchParams.set('scenario', 'whats-new-0.6.1')
  await page.goto(url.href)
  const app = await preparePreview(page)
  await app
    .getByRole('button', { name: 'Collapse sidebar', exact: true })
    .click()
  const news = app.getByRole('region', { name: "What's new in Megatron" })
  await news.getByText('Collapse the sidebar', { exact: true }).waitFor()
  await news
    .getByRole('button', { name: 'Show me', exact: true })
    .press('Enter')
  const toggle = app.locator('[data-whats-new="sidebar-toggle"]')
  await toggle
    .and(app.getByRole('button', { name: 'Pin sidebar', exact: true }))
    .waitFor()
  const ring = app.locator('[data-whats-new-ring="sidebar-toggle"]')
  await ring.waitFor()
  await ring.waitFor({ state: 'hidden' })
  await toggle.waitFor({ state: 'hidden' })
  await app
    .getByRole('button', { name: 'Pin sidebar', exact: true })
    .press('Enter')
}

export async function openSkillBudget(app) {
  await app
    .getByRole('button', { name: /^[\d,.]+(?: EST\.|K)? tokens$/ })
    .click()
  const dialog = app.getByRole('dialog')
  await dialog.getByText('What this number means?', { exact: true }).waitFor()
  return dialog
}

export async function sampleWebRepository(app) {
  const row = app.getByRole('button', { name: /^web-app(?:\s+\d+)?$/ })
  const expand = app.getByRole('button', {
    name: 'Expand Dev repositories',
    exact: true
  })
  await expand.or(row).first().waitFor()
  if (await expand.isVisible()) await expand.click()
  await row.waitFor()
  return row
}

async function verifySharedBudget(page, baseUrl) {
  for (const scenario of [
    'context-stripped',
    'context-refresh-unavailable',
    'context-unavailable'
  ]) {
    const url = new URL(baseUrl)
    url.searchParams.set('scenario', scenario)
    await page.goto(url.href)
    const app = await preparePreview(page)
    let dialog
    if (scenario === 'context-refresh-unavailable') {
      await selectPanel(app, 'Resident tax')
      await app.getByText(RESIDENT_SCALE, { exact: true }).waitFor()
      await app
        .getByRole('button', { name: 'Skills', exact: true })
        .first()
        .click()
      dialog = await openSkillBudget(app)
      await dialog
        .getByText('All descriptions are intact', { exact: true })
        .waitFor()
      await dialog
        .getByRole('button', { name: 'Check again', exact: true })
        .click()
      await dialog.getByText(/simulated measurement failure/).waitFor()
      await dialog
        .getByText('All descriptions are intact', { exact: true })
        .waitFor()
      continue
    }

    dialog = await openSkillBudget(app)
    await dialog.getByText('Not measured yet', { exact: true }).waitFor()
    await dialog
      .getByRole('button', { name: 'Run /context', exact: true })
      .press('Enter')
    if (scenario === 'context-unavailable') {
      await dialog.getByText(/simulated measurement failure/).waitFor()
      await dialog.getByText('Not measured yet', { exact: true }).waitFor()
      continue
    }
    await dialog
      .getByText('2 skills listed by name only', { exact: true })
      .waitFor()
    await dialog
      .getByRole('button', { name: /^qa-audit/ })
      .first()
      .click()
    await app.getByRole('button', { name: 'View files', exact: true }).waitFor()
    await selectPanel(app, 'Resident tax', { measure: false })
    await app.getByRole('button', { name: 'Refresh', exact: true }).waitFor()
    await app.getByText(RESIDENT_SCALE, { exact: true }).waitFor()
    await app.getByRole('button', { name: 'Refresh', exact: true }).click()
    await app.getByText(RESIDENT_SCALE, { exact: true }).waitFor()
    await page
      .getByRole('button', { name: 'Reset sample', exact: true })
      .click()
    const fresh = await openSkillBudget(await preparePreview(page))
    await fresh
      .getByRole('button', { name: 'Run /context', exact: true })
      .waitFor()
  }
}

async function verifyProjectHiding(page, app) {
  for (const section of ['Skills', 'Plugins', 'MCP servers']) {
    await app
      .getByRole('button', { name: section, exact: true })
      .first()
      .click()
    const row = await sampleWebRepository(app)
    const menu = app.getByRole('menu')
    if (section === 'Skills') {
      await page
        .getByRole('button', { name: 'Expand preview', exact: true })
        .click()
      for (const shortcut of ['Shift+F10', 'ContextMenu']) {
        await row.press(shortcut)
        await menu
          .getByRole('menuitem', { name: 'Hide from Megatron' })
          .waitFor()
        await page.keyboard.press('Escape')
        await menu.waitFor({ state: 'hidden' })
      }
      await page
        .getByRole('button', { name: 'Close preview', exact: true })
        .waitFor()
      await row.focus()
      await page.keyboard.press('Escape')
      await page
        .getByRole('button', { name: 'Expand preview', exact: true })
        .waitFor()
    }
    await row.click()
    await row.click({ button: 'right' })
    await menu.getByRole('menuitem', { name: 'Hide from Megatron' }).click()
    await row.waitFor({ state: 'hidden' })
    await app
      .getByText(/Hid web-app\. Show it again/)
      .last()
      .waitFor()
    const settings = await openSettings(app, 'Claude Code')
    await settings
      .getByRole('button', { name: 'Revoke access to Dev', exact: true })
      .waitFor()
    await settings
      .getByRole('list', { name: 'Hidden folders', exact: true })
      .getByRole('button', { name: /^Show .*web-app$/ })
      .click()
    await settings
      .getByRole('button', { name: 'Close', exact: true })
      .press('Enter')
    await sampleWebRepository(app)
  }
}

async function verifySingleTurnModel(page, baseUrl) {
  const url = new URL(baseUrl)
  url.searchParams.set('scenario', 'models-single-turn')
  await page.goto(url.href)
  const app = await preparePreview(page)
  await selectPanel(app, 'Models')
  const turns = app.getByRole('img', { name: /\bturns? ·/ })
  const single = app.getByRole('img', { name: /\b1 turn ·/ })
  await single.waitFor()
  const segments = await turns.all()
  await segments[0].focus()
  for (const segment of segments.slice(1)) {
    await page.keyboard.press('Tab')
    await waitForFocus(segment)
  }
  await page.keyboard.press('Tab')
  await waitForFocus(app.locator('tbody button[aria-pressed]').first())
}

export async function verifyMegatron064(page, baseUrl) {
  await verifySharedBudget(page, baseUrl)
  await page.goto(baseUrl)
  const app = await preparePreview(page)
  const news = await openWhatsNew(app)
  await news
    .getByText('Hide clones and old checkouts', { exact: true })
    .waitFor()
  await news
    .getByRole('button', { name: 'Show me', exact: true })
    .press('Enter')
  await news.waitFor({ state: 'hidden' })
  await verifyProjectHiding(page, app)
  await verifySingleTurnModel(page, baseUrl)
}

async function verifyStaleSkills(app) {
  await app.getByRole('button', { name: 'Skills', exact: true }).first().click()
  await app.getByRole('button', { name: 'All Skills', exact: true }).click()
  for (const name of STALE_SKILLS) {
    const row = app
      .locator('tbody tr')
      .filter({ has: app.getByText(name, { exact: true }) })
    assert.equal(
      await row.locator('svg.text-dormant').count(),
      1,
      `${name} has no sample invocations in 30 days, so it is stale.`
    )
  }
  const used = app
    .locator('tbody tr')
    .filter({ has: app.getByText('refactor', { exact: true }) })
  assert.equal(await used.locator('svg.text-dormant').count(), 0)
  const marker = app
    .locator('tbody tr')
    .filter({ has: app.getByText('qa-audit', { exact: true }) })
    .locator('svg.text-dormant')
  // A scroll after pointer entry dismisses the tooltip. Reveal the marker
  // first and move the pointer off it while the final scroll event settles.
  await marker.scrollIntoViewIfNeeded()
  await marker.page().mouse.move(0, 0)
  await marker.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve))
      )
  )
  await marker.hover()
  await app
    .getByText(STALE_TOOLTIP, { exact: true })
    .filter({ visible: true })
    .first()
    .waitFor()
}

async function verifyPluginContents(app, directory) {
  await app.getByRole('button', { name: 'Plugins', exact: true }).click()
  await app
    .locator('tbody tr')
    .filter({ hasText: 'frontend' })
    .filter({ hasText: 'team-tools' })
    .first()
    .click()
  for (const caption of [
    'MCP servers · 2',
    'Agents · 1',
    'Commands · 1',
    'LSP servers · 1'
  ])
    await app.getByText(caption, { exact: true }).waitFor()
  await app.getByText('http · mcp.figma.com', { exact: true }).waitFor()
  // The sample returns figma once per install (1.4.0 and 1.2.0), as the
  // desktop query does; the renderer's scopePluginDetail lists it once.
  assert.equal(await app.getByText('figma', { exact: true }).count(), 1)
  await app.locator('main').screenshot({
    path: join(directory, 'plugin-contents.png')
  })

  // A project view keeps only that project's install, so its components come
  // from the 1.2.0 project install alone.
  await app.getByRole('button', { name: 'Plugins', exact: true }).click()
  const expandDev = app.getByRole('button', {
    name: 'Expand Dev repositories',
    exact: true
  })
  if (await expandDev.isVisible()) await expandDev.click()
  await app.getByRole('button', { name: /^web-app/ }).click()
  await app
    .locator('tbody tr')
    .filter({ hasText: 'frontend' })
    .filter({ hasText: 'team-tools' })
    .first()
    .click()
  await app.getByText('MCP servers · 2', { exact: true }).waitFor()
  assert.equal(await app.getByText('figma', { exact: true }).count(), 1)
}

async function verifyFolderNarrowing(app) {
  const settings = await openSettings(app, 'Claude Code')
  await app
    .getByRole('button', { name: 'Revoke access to Dev', exact: true })
    .click()
  await app
    .getByRole('group', { name: 'Revoke Dev', exact: true })
    .getByRole('button', { name: 'Keep some folders…', exact: true })
    .click()
  await app
    .getByRole('button', { name: 'Revoke access to web-app', exact: true })
    .waitFor()
  assert.equal(
    await app
      .getByRole('button', { name: 'Revoke access to Dev', exact: true })
      .count(),
    0,
    'Narrowing replaces the parent grant with the kept repository.'
  )
  await settings
    .getByRole('button', { name: 'Close', exact: true })
    .press('Enter')
}

const CHAT_GROUP = /^Claude app chats \(\d+\)$/
const ESTIMATED_COST_CAVEAT =
  'Part of a branched conversation was cleaned up by Claude Code; its cost is an estimate.'

// Folderless Claude desktop chats fold into one row that opens by keyboard,
// read as titles or start dates, and never show their scratch path.
async function verifyClaudeAppChats(app) {
  for (const panel of ['Cost', 'History']) {
    await selectPanel(app, panel)
    const group = app.getByRole('button', { name: CHAT_GROUP }).first()
    await group.waitFor()
    assert.equal(await group.getAttribute('aria-expanded'), 'false')
    await group.focus()
    await group.press('Enter')
    assert.equal(await group.getAttribute('aria-expanded'), 'true')
    await app
      .getByText('Draft the Q4 planning memo', { exact: true })
      .first()
      .waitFor()
    assert.equal(
      await app
        .locator('main')
        .getByText(/scratch-/)
        .count(),
      0,
      `${panel} must name chats, never their scratch folders.`
    )
    await group.press('Enter')
  }
}

async function verifyEstimatedCost(page, baseUrl) {
  const url = new URL(baseUrl)
  url.searchParams.set('scenario', 'cost-estimated')
  await page.goto(url.href)
  const app = await preparePreview(page)
  await selectPanel(app, 'Cost')
  await app.getByText(ESTIMATED_COST_CAVEAT, { exact: true }).first().waitFor()
}

async function verifyResidentScale(app) {
  await selectPanel(app, 'Resident tax')
  await app.getByText(RESIDENT_SCALE, { exact: true }).waitFor()
}

export async function verifyReleaseFeatures(page, baseUrl, directory) {
  await page.goto(baseUrl)
  const app = await preparePreview(page)
  await verifyUpdatesAndWelcome(app, page, directory)
  await verifyStaleSkills(app)
  await verifyPluginContents(app, directory)
  await verifyResidentScale(app)
  await verifyClaudeAppChats(app)
  await verifyFolderNarrowing(app)
  await page.getByRole('button', { name: 'Reset sample', exact: true }).click()
  await app
    .getByRole('button', { name: 'Search skills', exact: false })
    .waitFor()
  await verifyEstimatedCost(page, baseUrl)
}
