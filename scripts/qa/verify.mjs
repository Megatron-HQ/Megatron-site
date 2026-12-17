import { launchBrowser } from '../../.claude/skills/visual-verify/browser-launch.mjs'
import {
  preparePreview,
  previewFrame,
  selectPanel,
  verifyPreview,
  verifySidebar
} from './preview.mjs'
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { verifyPreviewStates } from './states.mjs'
import { verifyInventoryChanges } from './inventory.mjs'
import { verifyUsageProjects } from './usage-projects.mjs'
import { verifyAnalyticsDeck, verifyAnimatedDeck } from './analytics-deck.mjs'
import {
  verifyFolderAccessAndWelcome,
  verifyPreviewSettings
} from './preview-settings.mjs'
import {
  verifyMegatron064,
  verifyReleaseFeatures,
  verifySidebarWhatsNew
} from './release-features.mjs'
import { verifyHistoricalWhatsNew, verifyMegatron030 } from './preview-v030.mjs'
import {
  verifyMcpInventory,
  verifyMcpAddAndSignIn,
  verifyMcpLayout,
  verifyMcpManagement,
  verifyMcpUsage
} from './preview-mcp.mjs'
import { verifyFeatureLinks } from './feature-links.mjs'
import {
  verifyReducedMotionWalkthrough,
  verifyWalkthrough
} from './walkthrough.mjs'
import {
  verifyFaq,
  verifyFaqWithoutJavaScript,
  verifyFaqQuestionCounts
} from './faq.mjs'

const baseUrl = process.env.MEGATRON_TEST_URL || 'http://127.0.0.1:5173/'
const windowsInstallerUrl =
  'https://github.com/Megatron-HQ/Megatron/releases/download/v0.6.4/megatron-0.6.4-setup.exe'
const directory = join(resolve(import.meta.dirname, '../..'), '.qa')
await mkdir(directory, { recursive: true })
const browser = await launchBrowser()
const errors = []
const externalRequests = []
const results = []

async function prepare(page) {
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (
      ['http:', 'https:'].includes(url.protocol) &&
      url.origin !== new URL(baseUrl).origin
    )
      externalRequests.push(request.url())
  })
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type()))
      errors.push(message.text())
  })
  const response = await page.goto(baseUrl)
  assert.equal(response.status(), 200)
  await preparePreview(page)
  await page.evaluate(() => document.fonts.ready)
}
async function checkOverflow(page, width) {
  const dimensions = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    width: window.innerWidth
  }))
  assert.ok(
    dimensions.scrollWidth <= dimensions.width,
    `Page overflow at ${width}: ${JSON.stringify(dimensions)}`
  )
}

try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    reducedMotion: 'reduce'
  })
  const page = await context.newPage()
  await prepare(page)
  assert.equal(
    await page.evaluate(() => scrollY),
    0,
    'The iframe must not pull the landing page down on load.'
  )
  assert.equal(await page.locator('i[data-lucide]').count(), 0)
  await page.screenshot({ path: join(directory, 'desktop.png') })
  await page.screenshot({
    path: join(directory, 'desktop-full.png'),
    fullPage: true
  })
  await verifyPreview(page)
  await verifyFeatureLinks(page)
  const desktopDeck = await verifyAnalyticsDeck(page)
  assert.ok(desktopDeck.checkedInline, 'Desktop opens analytics in place.')
  await verifyPreviewSettings(page)
  await verifyFolderAccessAndWelcome(page, baseUrl)
  await checkOverflow(page, 1440)
  await verifyReleaseFeatures(page, baseUrl, join(directory, 'release'))
  await verifyMegatron064(page, baseUrl)
  await verifySidebarWhatsNew(page, baseUrl)
  await verifyMegatron030(page, baseUrl)
  await verifyHistoricalWhatsNew(page, baseUrl)
  await checkOverflow(page, 1440)
  await page.goto(baseUrl)
  const mcpApp = await preparePreview(page)
  await verifyMcpInventory(page, mcpApp)
  await verifyMcpManagement(mcpApp)
  await verifyMcpUsage(page, mcpApp)
  await page.goto(baseUrl)
  await verifyMcpAddAndSignIn(await preparePreview(page))
  results.push(
    'Megatron 0.6.4 About, shared Skills and Resident tax checks, project hiding and restoration, single-turn Models navigation, and historical release highlights passed.'
  )
  results.push(
    'Megatron 0.3.0: daily and hourly token details, keyboard focus, Claude Code Folder switching and recovery, linked skills and scan warnings passed.'
  )
  results.push(
    'Megatron 0.2.0: unsupported update state and automatic-check switch, welcome replay by keyboard, stale-skill markers and tooltip, plugin contents, Resident tax 200K scale caption, Claude app chats folded and opened by keyboard in Cost and History without scratch paths, the estimated-lineage cost caveat, and folder narrowing passed.'
  )
  results.push(
    'Actual renderer geometry, sorting and keyboard rows, files and tree resizing, activity dialogs, settings, install-specific plugin actions, all Usage panels, independent windows, reset, expansion and Escape passed.'
  )
  results.push(
    'Analytics card stack: list order, reachable strips, card figures matching every opened view, in-place switching, expand/collapse, Escape and focus return, skill invocations, theme sync and sample recovery passed.'
  )

  await page.locator('#preview-skills').focus()
  await page.keyboard.press('ArrowRight')
  assert.equal(
    await page.locator('#preview-plugins').getAttribute('aria-selected'),
    'true'
  )
  const app = previewFrame(page)
  await app.getByRole('button', { name: 'Plugins', exact: true }).waitFor()
  await page.locator('#preview-usage').click()
  await selectPanel(app, 'Cost')
  assert.equal(
    await page.locator('#preview-usage').getAttribute('aria-selected'),
    'true'
  )
  await page
    .locator('#product')
    .screenshot({ path: join(directory, 'cost-preview.png') })
  // A Windows runner's user agent starts on the Windows tab, which hides Copy.
  const macTab = page.getByRole('tab', { name: 'macOS', exact: true })
  await macTab.click()
  await macTab.press('ArrowRight')
  assert.equal(
    await page
      .getByRole('tab', { name: 'Windows', exact: true })
      .getAttribute('aria-selected'),
    'true'
  )
  const windowsPanel = page.locator('#install-panel-windows')
  assert.ok(await windowsPanel.isVisible())
  assert.equal(
    await page.locator('.release-status strong').textContent(),
    'Megatron 0.6.4'
  )
  assert.equal(
    await windowsPanel
      .getByRole('link', { name: 'Download for Windows' })
      .getAttribute('href'),
    windowsInstallerUrl
  )
  assert.equal(
    await windowsPanel.locator('.install-size').textContent(),
    '107 MB'
  )
  assert.equal(await page.locator('#install-panel-mac').isVisible(), false)
  await page.keyboard.press('Home')
  assert.equal(await macTab.getAttribute('aria-selected'), 'true')
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], {
    origin: new URL(baseUrl).origin
  })
  const installCommands = [
    'brew install --cask megatron-hq/tap/megatron',
    'curl -fsSL https://github.com/Megatron-HQ/Megatron/releases/latest/download/install.sh | bash'
  ]
  for (const [index, command] of installCommands.entries()) {
    await page.locator('[data-copy-status]').evaluate((status) => {
      status.textContent = ''
    })
    await page.locator('[data-copy-install]').nth(index).click()
    await page.waitForFunction(
      () =>
        /copied|selected/i.test(
          document.querySelector('[data-copy-status]').textContent
        ),
      null,
      { timeout: 5000 }
    )
    if (/copied/i.test(await page.locator('[data-copy-status]').textContent()))
      assert.equal(
        await page.evaluate(() => navigator.clipboard.readText()),
        command
      )
  }
  assert.ok(
    await page
      .locator('a[href="https://github.com/Megatron-HQ/Megatron#install"]')
      .count()
  )
  results.push(
    'Host arrow-key tabs, Cost navigation, platform tabs, both install-command copies and keyboard FAQ disclosure passed.'
  )
  await page.goto(baseUrl)
  await verifyPreviewStates(page, baseUrl)
  results.push(
    'Source/chevron behavior, conditional columns, budget audit filters, palette cross-section navigation, remaining file statuses, folder grants, scoped updates, invocation return filters, every time window, and loading/error/empty/action-failure states passed.'
  )
  await verifyInventoryChanges(page, baseUrl, join(directory, 'inventory'))
  await verifyUsageProjects(page, baseUrl, join(directory, 'usage-projects'))
  results.push(
    'Retained project search, coverage, and pending/retry/recovered folders passed in Skills and Plugins at all four widths.'
  )
  results.push(
    'Live sample additions/edits/deletions, moves, project/detail recovery, child-only warnings, preserved Usage periods, and retained manual-rescan feedback passed at all four widths.'
  )

  for (const width of [375, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 1000 })
    await page.goto(baseUrl)
    await verifyFaq(page, directory)
    const frame = await preparePreview(page)
    await verifySidebar(page, frame)
    await verifyFeatureLinks(page)
    await verifyAnalyticsDeck(page)
    await checkOverflow(page, width)
    const [walkthrough, reset] = await Promise.all([
      page
        .getByRole('button', { name: 'Play walkthrough', exact: true })
        .boundingBox(),
      page
        .getByRole('button', { name: 'Reset sample', exact: true })
        .boundingBox()
    ])
    assert.equal(
      walkthrough.y,
      reset.y,
      `Walkthrough and reset share a row at ${width}px.`
    )
    await verifyMcpLayout(page, frame)
    for (const panel of [
      'Activity',
      'History',
      'Tokens',
      'Cost',
      'Models',
      'Skills',
      'MCP servers',
      'Resident tax'
    ]) {
      await selectPanel(frame, panel)
      await checkOverflow(page, width)
    }
    await page
      .getByRole('button', { name: 'Reset sample', exact: true })
      .click()
    await frame
      .getByRole('button', { name: 'Search skills', exact: false })
      .waitFor()
    const measureFrame = () =>
      page.locator('.preview-viewport').evaluate((element) => {
        const appFrame = element.querySelector('[data-preview-frame]')
        return {
          available: element.clientWidth,
          layout: appFrame.offsetWidth,
          rendered: appFrame.getBoundingClientRect().width
        }
      })
    const inline = await measureFrame()
    assert.ok(
      inline.layout >= 860,
      'Keep the app minimum width instead of redesigning its layout.'
    )
    assert.ok(
      inline.rendered <= inline.available + 1,
      'Narrow screens must scale the whole app into view, not pan it.'
    )
    if (width === 375) {
      await page
        .getByRole('button', { name: 'Expand preview', exact: true })
        .click()
      const expanded = await measureFrame()
      assert.ok(
        expanded.rendered > inline.rendered &&
          expanded.rendered <= expanded.available + 1,
        'Expanding must show the whole app larger than the inline preview.'
      )
      await checkOverflow(page, width)
      await page
        .getByRole('button', { name: 'Close preview', exact: true })
        .click()
      await page.evaluate(() => window.scrollTo(0, 0))
      await page.screenshot({ path: join(directory, 'mobile.png') })
      await page.screenshot({
        path: join(directory, 'mobile-full.png'),
        fullPage: true
      })
      await page.locator('[data-menu-toggle]').click()
      assert.equal(await page.locator('#mobile-navigation').isVisible(), true)
      await page.keyboard.press('Escape')
      assert.equal(await page.locator('#mobile-navigation').isVisible(), false)
      await page.locator('[data-menu-toggle]').click()
      await page
        .locator('#mobile-navigation')
        .getByRole('link', { name: 'Get Megatron' })
        .click()
      assert.equal(await page.locator('#mobile-navigation').isVisible(), false)
      assert.equal(new URL(page.url()).hash, '#get-started')
    }
  }
  results.push(
    'All eight Usage views and the analytics card stack at 375/768/1024/1440px passed, including responsive layouts, full-screen opening and scaled app navigation.'
  )
  const macPreview = new URL(baseUrl)
  macPreview.searchParams.set('platform', 'darwin')
  await page.goto(macPreview.href)
  await verifySidebar(page, await preparePreview(page), 'Meta+b')
  results.push(
    'Sidebar collapse, focus, section peek, Escape, selection, expansion and reset passed at all four widths. The macOS sample also accepted Command+B.'
  )

  const motionPage = await context.newPage()
  await prepare(motionPage)
  const motion = await motionPage.evaluate(() => ({
    reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
    transitions: getComputedStyle(document.querySelector('.button'))
      .transitionDuration,
    scroll: getComputedStyle(document.documentElement).scrollBehavior
  }))
  assert.equal(motion.reduced, true)
  assert.equal(motion.scroll, 'auto')
  assert.ok(
    motion.transitions.split(',').every((value) => value.trim() === '0s')
  )
  await motionPage.setViewportSize({ width: 375, height: 900 })
  await verifyReducedMotionWalkthrough(motionPage)
  await checkOverflow(motionPage, 375)
  const noScriptContext = await browser.newContext({
    viewport: { width: 375, height: 900 },
    javaScriptEnabled: false
  })
  const noScriptPage = await noScriptContext.newPage()
  await noScriptPage.goto(baseUrl)
  await verifyFaqWithoutJavaScript(noScriptPage)
  assert.ok(await noScriptPage.locator('#install-commands').isVisible())
  const noScriptWindowsDownload = noScriptPage.getByRole('link', {
    name: 'Download for Windows'
  })
  assert.ok(await noScriptWindowsDownload.isVisible())
  assert.equal(
    await noScriptWindowsDownload.getAttribute('href'),
    windowsInstallerUrl
  )
  assert.equal(
    await noScriptPage.locator('[data-install-tabs]').isVisible(),
    false
  )
  await checkOverflow(noScriptPage, 375)
  const windowsContext = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
  })
  const windowsPage = await windowsContext.newPage()
  await windowsPage.goto(baseUrl)
  assert.equal(
    await windowsPage
      .getByRole('tab', { name: 'Windows', exact: true })
      .getAttribute('aria-selected'),
    'true'
  )
  assert.equal(
    await windowsPage.locator('#install-panel-mac').isVisible(),
    false
  )
  await windowsContext.close()
  await verifyFaqQuestionCounts(browser, baseUrl)
  results.push(
    'FAQ: five initial questions, generic reveal/collapse, keyboard focus, retained open answers, future question counts and no-JavaScript access passed at every responsive width.'
  )
  results.push(
    'Reduced motion, both install paths readable without JavaScript, and Windows visitors starting on the Windows tab passed.'
  )

  const normalContext = await browser.newContext({
    viewport: { width: 1440, height: 600 },
    reducedMotion: 'no-preference'
  })
  const normalPage = await normalContext.newPage()
  await prepare(normalPage)
  await verifyWalkthrough(normalPage)
  results.push(
    'Preview walkthrough looping, all four sections, page scrolling, visibility pause, explicit takeover, return, link arrivals, reset and reduced motion passed.'
  )
  await normalPage.setViewportSize({ width: 1440, height: 1000 })
  await normalPage.goto(baseUrl)
  await preparePreview(normalPage)
  await normalPage.locator('[data-preview-frame]').scrollIntoViewIfNeeded()
  const normalApp = previewFrame(normalPage)
  await verifyFeatureLinks(normalPage)
  await normalApp.locator('tbody tr').last().scrollIntoViewIfNeeded()
  await normalApp.locator('tbody tr').last().hover()
  const scrollBeforeWheel = await normalPage.evaluate(() => scrollY)
  await normalPage.mouse.wheel(0, 500)
  await normalPage.waitForFunction(
    (before) => scrollY > before,
    scrollBeforeWheel
  )
  await normalPage.locator('.desktop-nav a[href="#analytics"]').click()
  await normalPage.waitForFunction(() =>
    document.querySelector('[data-header]').classList.contains('is-scrolled')
  )
  await normalPage.waitForFunction(() =>
    document.querySelector('.analytics-list').classList.contains('is-in-view')
  )
  await verifyAnimatedDeck(normalPage)
  await normalPage.emulateMedia({ reducedMotion: 'reduce' })
  assert.equal(
    await normalPage.evaluate(
      () => getComputedStyle(document.documentElement).scrollBehavior
    ),
    'auto'
  )
  results.push(
    'Wheel scrolling at the preview edge, default scroll effects, the animated card open/close and changing reduced motion passed.'
  )

  assert.deepEqual(errors, [], `Browser errors: ${errors.join('\n')}`)
  assert.deepEqual(
    externalRequests,
    [],
    'The preview and marketing page must use local static assets only.'
  )
  await writeFile(
    join(directory, 'results.json'),
    JSON.stringify({ results, errors }, null, 2)
  )
  console.log(JSON.stringify({ results, errors }, null, 2))
} finally {
  await browser.close()
}
