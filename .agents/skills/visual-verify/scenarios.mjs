import { focusForTooltip } from '../../../scripts/qa/interactions.mjs'
import { openAnalyticsView } from '../../../scripts/qa/analytics-deck.mjs'
import {
  openSkillBudget,
  sampleWebRepository
} from '../../../scripts/qa/release-features.mjs'
import {
  openMcpAddDialog,
  openMcpCheckDialog,
  openMcpInventory,
  openMcpServer
} from '../../../scripts/qa/preview-mcp.mjs'
import {
  measureResidentTax,
  openSkill,
  openResidentCategory,
  openSettings,
  preparePreview,
  selectPanel
} from '../../../scripts/qa/preview.mjs'
import {
  openClaudeFolderSettings,
  openLinkedSkill,
  openTokenDetails,
  openWhatsNew
} from '../../../scripts/qa/preview-v030.mjs'

async function product(page, action = async () => {}) {
  const app = await preparePreview(page)
  await action(app)
  await page.locator('#product').scrollIntoViewIfNeeded()
  await app.locator('body').evaluate(() => document.fonts.ready)
}
function sample(name, screen, action) {
  return { name, screen, run: (page) => product(page, action) }
}
async function plugin(app, name, marketplace) {
  await app.getByRole('button', { name: 'Plugins', exact: true }).click()
  await app
    .locator('tbody tr')
    .filter({ hasText: name })
    .filter({ hasText: marketplace })
    .first()
    .click()
  await app
    .getByRole('button', { name: 'Back to plugins', exact: true })
    .waitFor()
}
export const scenarios = [
  {
    name: 'hero-section',
    screen: 'hero',
    async run(page) {
      await preparePreview(page)
      await page.evaluate(() => window.scrollTo(0, 0))
      await page.locator('#hero-title').waitFor()
    }
  },
  sample('product-demo-skills', 'demo-skills', async (app) => {
    await app.locator('tbody tr').first().waitFor()
  }),
  sample('product-demo-skills-search', 'demo-skills', async (app) => {
    await app
      .getByRole('button', { name: 'Search skills', exact: false })
      .click()
    await app
      .getByPlaceholder('Search skills, plugins, MCP servers, projects...')
      .fill('design')
    await app.getByRole('option').first().waitFor()
  }),
  sample('product-demo-skills-filter-global', 'demo-skills', async (app) => {
    await app.getByRole('button', { name: 'Global', exact: true }).click()
  }),
  sample('product-demo-skills-project-empty', 'demo-skills', async (app) => {
    const expand = app.getByRole('button', {
      name: 'Expand project list',
      exact: true
    })
    if (await expand.isVisible()) await expand.click()
    await app
      .getByRole('button', { name: 'Expand Dev repositories', exact: true })
      .click()
    // Since 0.2.0 repositories without skills sit in a collapsed group.
    await app
      .getByRole('button', { name: 'Expand 1 without skills', exact: true })
      .click()
    await app.getByRole('button', { name: /^empty-lab/ }).click()
    await app
      .getByText('No skills found in empty-lab', { exact: true })
      .waitFor()
  }),
  sample('product-demo-skill-detail', 'demo-skills', (app) =>
    openSkill(app, 'design-system')
  ),
  sample('product-demo-linked-skill', 'demo-skills', openLinkedSkill),
  sample(
    'product-demo-claude-code-folder',
    'demo-skills',
    openClaudeFolderSettings
  ),
  sample('product-demo-whats-new', 'demo-skills', openWhatsNew),
  sample('product-demo-skill-manual', 'demo-skills', (app) =>
    openSkill(app, 'manual-plan')
  ),
  sample('product-demo-skill-files', 'demo-skills', async (app) => {
    await openSkill(app)
    await app.getByRole('button', { name: 'View files', exact: true }).click()
    await app.getByRole('tree', { name: 'Skill files' }).waitFor()
  }),
  sample('product-demo-skill-file-status', 'demo-skills', async (app) => {
    await openSkill(app)
    await app.getByRole('button', { name: 'View files', exact: true }).click()
    await app.getByLabel('Filter skill files').fill('large-report')
    await app
      .getByRole('treeitem')
      .filter({ hasText: 'large-report.json' })
      .click()
    await app.getByText('File too large to preview.', { exact: true }).waitFor()
  }),
  sample('product-demo-skill-history', 'demo-skills', async (app) => {
    await openSkill(app)
    await app
      .getByRole('button', { name: /invocations?$/ })
      .first()
      .click()
    await app.getByRole('dialog').getByLabel('Search activity').waitFor()
  }),
  sample('product-demo-budget', 'demo-skills', async (app) => {
    const dialog = await openSkillBudget(app)
    await dialog.getByText('Not measured yet', { exact: true }).waitFor()
  }),
  sample('product-demo-budget-intact', 'demo-skills', async (app) => {
    const dialog = await openSkillBudget(app)
    await dialog
      .getByRole('button', { name: 'Run /context', exact: true })
      .click()
    await dialog
      .getByText('All descriptions are intact', { exact: true })
      .waitFor()
  }),
  {
    name: 'product-demo-budget-stripped',
    screen: 'demo-skills',
    async run(page) {
      const url = new URL(page.url())
      url.searchParams.set('scenario', 'context-stripped')
      await page.goto(url.href)
      await product(page, async (app) => {
        const dialog = await openSkillBudget(app)
        await dialog
          .getByRole('button', { name: 'Run /context', exact: true })
          .click()
        await dialog
          .getByText('2 skills listed by name only', { exact: true })
          .waitFor()
      })
    }
  },
  sample('product-demo-project-hide-menu', 'demo-skills', async (app) => {
    const repository = await sampleWebRepository(app)
    await repository.click({ button: 'right' })
    await app.getByRole('menuitem', { name: 'Hide from Megatron' }).waitFor()
  }),
  sample('product-demo-settings-dark', 'demo-skills', async (app) => {
    await app.getByRole('button', { name: 'Settings', exact: true }).click()
    await app.getByRole('radio', { name: 'Dark', exact: true }).focus()
    await app.getByRole('radio', { name: 'Dark', exact: true }).press('Enter')
  }),
  sample('product-demo-project-folders', 'demo-skills', async (app) => {
    const settings = await openSettings(app, 'Claude Code')
    await settings.getByRole('list', { name: 'Project folders' }).waitFor()
  }),
  sample('product-demo-plugins', 'demo-plugins', async (app) => {
    await app.getByRole('button', { name: 'Plugins', exact: true }).click()
    await app.locator('tbody tr').first().waitFor()
  }),
  sample('product-demo-plugin-mixed', 'demo-plugins', (app) =>
    plugin(app, 'frontend', 'team-tools')
  ),
  sample('product-demo-plugin-unknown', 'demo-plugins', (app) =>
    plugin(app, 'docs', 'community')
  ),
  sample('product-demo-plugin-uninstall', 'demo-plugins', async (app) => {
    await plugin(app, 'commit', 'team-tools')
    await app.getByRole('button', { name: 'Uninstall', exact: true }).click()
    await app.getByRole('dialog').waitFor()
  }),
  sample('product-demo-mcp', 'demo-mcp', openMcpInventory),
  sample('product-demo-mcp-detail', 'demo-mcp', openMcpServer),
  sample('product-demo-mcp-check', 'demo-mcp', openMcpCheckDialog),
  sample('product-demo-mcp-add', 'demo-mcp', openMcpAddDialog),
  sample('product-demo-resident-tax-consent', 'demo-usage', async (app) => {
    await selectPanel(app, 'Resident tax', { measure: false })
    await app
      .getByRole('button', { name: 'Run /context', exact: true })
      .waitFor()
  }),
  sample('product-demo-mcp-remove-confirm', 'demo-mcp', async (app) => {
    await openMcpServer(app, 'build-preview')
    await app.getByRole('button', { name: 'Remove', exact: true }).click()
    await app.getByRole('dialog', { name: /Remove build-preview/ }).waitFor()
  }),
  sample('product-demo-usage-mcp', 'demo-usage', async (app) => {
    await selectPanel(app, 'MCP servers')
    await app.getByText('Calls over time', { exact: true }).waitFor()
  }),
  ...[
    'Activity',
    'History',
    'Tokens',
    'Cost',
    'Models',
    'Skills',
    'Resident tax'
  ].map((panel) =>
    sample(
      'product-demo-usage-' +
        (panel === 'Resident tax' ? 'resident' : panel.toLowerCase()),
      'demo-usage',
      async (app) => {
        await selectPanel(app, panel)
        if (panel === 'Resident tax')
          await app.getByText('Global baseline', { exact: true }).waitFor()
      }
    )
  ),
  ...[
    'Skills',
    'Custom agents',
    'Memory files',
    'MCP tools',
    'System prompt',
    'System tools',
    'Messages',
    'MCP server instructions'
  ].map((category) =>
    sample(
      `product-demo-resident-${category.toLowerCase().replaceAll(' ', '-')}`,
      'demo-usage',
      async (app) => {
        await openResidentCategory(app, category)
        await app
          .getByRole('dialog')
          .locator('table, summary')
          .first()
          .waitFor()
      }
    )
  ),
  ...['Tools', 'Cache breakpoints'].map((view) =>
    sample(
      `product-demo-resident-system-detail-${view.toLowerCase().replaceAll(' ', '-')}`,
      'demo-usage',
      async (app) => {
        await openResidentCategory(app, 'System prompt')
        const detailView = app
          .getByRole('dialog')
          .getByRole('radio', { name: view, exact: true })
        await detailView.focus()
        await detailView.press('Enter')
        if (view === 'Tools') {
          const disclosure = app.getByRole('dialog').locator('summary').first()
          await disclosure.focus()
          await disclosure.press('Enter')
        }
      }
    )
  ),
  ...[
    ['context-unavailable', "Couldn't measure resident context"],
    ['context-unreadable', /An illustrative unrecognized output format/],
    ['recorded-empty', 'No interactive Claude Code 2.1.300+ session yet'],
    ['projects-missing', 'Missing project folders'],
    ['projects-missing-warning', 'Scan needs attention']
  ].map(([scenario, message]) => ({
    name: `product-demo-${scenario}`,
    screen: scenario.startsWith('projects') ? 'demo-skills' : 'demo-usage',
    async run(page) {
      const url = new URL(page.url())
      url.searchParams.set('scenario', scenario)
      await page.goto(url.href)
      await product(page, async (app) => {
        let surface = app
        if (scenario.startsWith('projects'))
          surface = await openSettings(app, 'Claude Code')
        else if (scenario === 'recorded-empty')
          await openResidentCategory(app, 'System prompt')
        else await selectPanel(app, 'Resident tax')
        const status = surface.getByText(message, {
          exact: typeof message === 'string'
        })
        await status.waitFor()
        if (scenario.startsWith('projects'))
          await status.scrollIntoViewIfNeeded()
      })
    }
  })),
  sample('product-demo-usage-tokens-hourly', 'demo-usage', async (app) => {
    await selectPanel(app, 'Tokens')
    await app.getByRole('radio', { name: '24 hours', exact: true }).click()
  }),
  sample('product-demo-usage-tokens-exact', 'demo-usage', async (app) => {
    await selectPanel(app, 'Tokens')
    await focusForTooltip(
      app.locator('.text-usage-stat [tabindex="0"]').first()
    )
    await app
      .getByRole('tooltip')
      .getByText(/exact tokens/)
      .waitFor()
  }),
  sample('product-demo-usage-history-token-only', 'demo-usage', async (app) => {
    await selectPanel(app, 'History')
    await app
      .getByRole('navigation', { name: 'Contribution year', exact: true })
      .getByRole('button', { name: '2024', exact: true })
      .click()
    await focusForTooltip(
      app.getByRole('button', {
        name: /^(?:July 1, 2024|1 July 2024) · Prompt history unavailable$/
      })
    )
    await app
      .getByRole('tooltip')
      .getByText('162,200 exact tokens', { exact: true })
      .waitFor()
  }),
  sample('product-demo-usage-calendar-year', 'demo-usage', async (app) => {
    await selectPanel(app, 'History')
    await app
      .getByRole('navigation', { name: 'Contribution year', exact: true })
      .getByRole('button', { name: '2024', exact: true })
      .click()
    await app
      .getByRole('group', {
        name: 'Daily activity calendar for 2024',
        exact: true
      })
      .waitFor()
  }),
  sample('product-demo-usage-calendar-details', 'demo-usage', async (app) => {
    await selectPanel(app, 'History')
    await app
      .getByRole('group', {
        name: 'Daily activity calendar for 2026',
        exact: true
      })
      .locator('button[aria-haspopup="dialog"]')
      .last()
      .click()
    await app
      .getByRole('dialog')
      .getByText(/estimated tokens processed/)
      .waitFor()
  }),
  sample(
    'product-demo-history-projects-expanded',
    'demo-usage',
    async (app) => {
      await selectPanel(app, 'History')
      const timeline = app.getByRole('region', {
        name: 'Project timeline',
        exact: true
      })
      await timeline.getByRole('button', { name: /more projects/ }).click()
      await timeline
        .getByRole('button', { name: 'Show fewer', exact: true })
        .waitFor()
    }
  ),
  sample('product-demo-history-month-tooltip', 'demo-usage', async (app) => {
    await selectPanel(app, 'History')
    await app
      .getByRole('navigation', { name: 'Contribution year', exact: true })
      .getByRole('button', { name: '2024', exact: true })
      .click()
    const month = app
      .getByRole('region', { name: 'Project timeline', exact: true })
      .getByRole('img', { name: /Jul 2024.*recorded prompts/ })
      .first()
    await focusForTooltip(month)
    await app
      .getByRole('tooltip')
      .getByText(/of this month’s prompts/)
      .waitFor()
  }),
  sample('product-demo-history-busiest-day', 'demo-usage', async (app) => {
    await selectPanel(app, 'History')
    await app.getByRole('button', { name: /^Busiest day:/ }).click()
    await app
      .getByRole('dialog')
      .getByText(/Activity details/)
      .waitFor()
  }),
  ...['Tokens', 'Activity', 'History', 'Resident tax'].map((panel) =>
    sample(
      `product-demo-usage-${panel.toLowerCase().replaceAll(' ', '-')}-dark`,
      'demo-usage',
      async (app) => {
        await app.getByRole('button', { name: 'Settings', exact: true }).focus()
        await app
          .getByRole('button', { name: 'Settings', exact: true })
          .press('Enter')
        await app.getByRole('radio', { name: 'Dark', exact: true }).focus()
        await app
          .getByRole('radio', { name: 'Dark', exact: true })
          .press('Enter')
        await app.getByRole('button', { name: 'Close', exact: true }).focus()
        await app
          .getByRole('button', { name: 'Close', exact: true })
          .press('Enter')
        await app.getByRole('button', { name: 'Usage', exact: true }).focus()
        await app
          .getByRole('button', { name: 'Usage', exact: true })
          .press('Enter')
        const target = app
          .getByRole('navigation', { name: 'Usage panels' })
          .getByRole('button', { name: panel, exact: true })
        await target.focus()
        await target.press('Enter')
        await app.locator('header').getByText(panel, { exact: true }).waitFor()
        if (panel === 'Resident tax') {
          await measureResidentTax(app)
          await app.getByText('Global baseline', { exact: true }).waitFor()
        }
      }
    )
  ),
  sample('product-demo-usage-cost-details', 'demo-usage', async (app) => {
    await selectPanel(app, 'Cost')
    await app.getByRole('radio', { name: '24 hours', exact: true }).click()
    await app.locator('button[aria-haspopup="dialog"]:visible').first().click()
    await app
      .getByRole('dialog')
      .getByText(/Cost details/)
      .waitFor()
  }),
  sample('product-demo-token-details-day', 'demo-usage', (app) =>
    openTokenDetails(app, '7 days')
  ),
  sample('product-demo-token-details-hour', 'demo-usage', (app) =>
    openTokenDetails(app, '24 hours')
  ),
  sample('product-demo-usage-invocations', 'demo-usage', async (app) => {
    await selectPanel(app, 'Skills')
    await app
      .getByRole('button', { name: /skill invocations/ })
      .first()
      .click()
    await app.getByRole('dialog').getByLabel('Search invocations').waitFor()
  }),
  sample('product-demo-usage-effort', 'demo-usage', async (app) => {
    await selectPanel(app, 'Models')
    await app.locator('tbody button[aria-pressed]').first().click()
  }),
  {
    name: 'product-demo-expanded',
    screen: 'demo-skills',
    async run(page) {
      await product(page)
      await page
        .getByRole('button', { name: 'Expand preview', exact: true })
        .click()
      await page.locator('[data-preview-host][data-expanded="true"]').waitFor()
    }
  },
  ...[
    ['features-section', 'features', '.features-section'],
    ['analytics-section', 'analytics', '#analytics'],
    ['why-local-section', 'local', '#local'],
    ['installation-section', 'install', '#get-started']
  ].map(([name, screen, selector]) => ({
    name,
    screen,
    async run(page) {
      await preparePreview(page)
      await page.locator(selector).scrollIntoViewIfNeeded()
    }
  })),
  {
    name: 'analytics-deck-open',
    screen: 'analytics',
    async run(page) {
      await preparePreview(page)
      await page.locator('#analytics').scrollIntoViewIfNeeded()
      const view = await openAnalyticsView(page, 'tokens')
      await view.locator('body').evaluate(() => document.fonts.ready)
    }
  },
  {
    name: 'faq-section',
    screen: 'faq',
    async run(page) {
      await preparePreview(page)
      await page.locator('.faq-section').scrollIntoViewIfNeeded()
      await page.locator('.faq-list summary').first().click()
    }
  },
  {
    name: 'mobile-navigation',
    screen: 'navigation',
    async shouldSkip(page, size) {
      return size.width < 768 ? null : 'Desktop navigation is already visible.'
    },
    async run(page) {
      await preparePreview(page)
      await page.evaluate(() => window.scrollTo(0, 0))
      await page.locator('[data-menu-toggle]').click()
      await page.locator('#mobile-navigation').waitFor()
    }
  }
]
