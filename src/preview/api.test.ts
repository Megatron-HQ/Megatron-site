import assert from 'node:assert/strict'
import test from 'node:test'
import provenance from '../../vendor/megatron/provenance.json' with { type: 'json' }
import {
  ADDITIONAL_PARENT,
  ADDITIONAL_PROJECT,
  API_PROJECT,
  EMPTY_PROJECT,
  NESTED_PROJECT,
  SAMPLE_HOME,
  SAMPLE_PARENT,
  SAMPLE_PROJECT
} from './fixtures.ts'
import { isWithinProjectPath } from '../../vendor/megatron/src/shared/project-path.ts'

test('the sidebar preference stays within the sample until reset', async () => {
  const { api, reset } = await createDemo()
  assert.equal(api.getInitialSidebarCollapsed(), false)

  await api.setSidebarCollapsed(true)
  await api.setLastSection('usage')
  assert.equal(api.getInitialSidebarCollapsed(), true)
  assert.equal((await createDemo()).api.getInitialSidebarCollapsed(), false)

  reset()
  assert.equal(api.getInitialSidebarCollapsed(), false)
})

test('context baseline is independent of session usage and separates deferred and reserved space', async () => {
  const { api } = await createDemo({ scenario: 'usage-empty' })
  assert.equal(typeof api.getContextBaseline, 'function')
  const result = await api.getContextBaseline()
  assert.equal(result.ok, true)
  if (!result.ok) return
  assert.equal(result.usage.totalTokens, 32000)
  assert.equal(result.usage.windowTokens, 1000000)
  assert.equal(
    result.usage.categories
      .filter((row) => row.group === 'used')
      .reduce((sum, row) => sum + row.tokens, 0),
    32000
  )
  assert.ok(
    result.usage.categories.some(
      (row) => row.group === 'deferred' && row.tokens > 0
    )
  )
  assert.ok(
    result.usage.categories.some(
      (row) => row.group === 'buffer' && row.tokens > 0
    )
  )
  assert.ok(
    result.usage.categories.some(
      (row) => row.group === 'free' && row.tokens > 0
    )
  )
  result.usage.categories[0].name = 'Changed by caller'
  const next = await api.getContextBaseline()
  assert.ok(next.ok && next.usage.categories[0].name !== 'Changed by caller')
})

test('recorded context contains self-consistent synthetic request details without sharing mutable data', async () => {
  const { api } = await createDemo()
  assert.equal(typeof api.getRecordedRequest, 'function')
  const request = await api.getRecordedRequest()
  assert.ok(request)
  assert.equal(request.cwd, SAMPLE_PROJECT)
  for (const block of [
    ...request.systemBlocks,
    ...request.hookOutputs,
    ...request.mcpInstructions
  ])
    assert.equal(block.chars, block.text.length)
  for (const tool of request.tools)
    assert.equal(
      tool.chars,
      JSON.stringify(JSON.parse(tool.definitionJson)).length
    )
  assert.ok(
    request.tools.every(
      (tool, index, rows) => index === 0 || rows[index - 1].chars >= tool.chars
    )
  )
  assert.ok(request.cacheBreakpoints.some((row) => row.path === 'system[1]'))
  request.systemBlocks[0].text = 'Changed by caller'
  assert.notEqual(
    (await api.getRecordedRequest())!.systemBlocks[0].text,
    'Changed by caller'
  )
})

test('context measurement distinguishes CLI failure, unreadable output, and unavailable recordings', async () => {
  for (const scenario of ['context-unavailable', 'context-unreadable']) {
    const { api } = await createDemo({ scenario })
    assert.equal(typeof api.getContextBaseline, 'function')
    const result = await api.getContextBaseline()
    assert.equal(result.ok, false)
    if (result.ok) continue
    assert.ok(result.error.length > 0)
    assert.equal(
      typeof result.raw === 'string',
      scenario === 'context-unreadable'
    )
  }
  const { api } = await createDemo({ scenario: 'recorded-empty' })
  assert.equal(typeof api.getRecordedRequest, 'function')
  assert.equal(await api.getRecordedRequest(), null)
})

test('reset suppresses notices from a pending context measurement', async () => {
  const notices: string[] = []
  const { api, reset } = await createDemo({
    actionDelayMs: 10,
    onNotice: (message: string) => notices.push(message)
  })
  assert.equal(typeof api.getContextBaseline, 'function')
  const pending = api.getContextBaseline()
  reset()
  assert.equal((await pending).ok, false)
  assert.equal((await api.listSkills()).contextBudget.measured, null)
  assert.equal(notices.length, 0)
  await api.getContextBaseline()
  assert.equal(notices.length, 1)
  assert.match(notices[0], /sample|synthetic/i)
})

test('the skill budget uses the same sample measurement as Resident tax', async () => {
  const { api, reset } = await createDemo({ scenario: 'context-stripped' })
  const before = await api.listSkills()
  assert.equal(before.contextBudget.measured, null)
  assert.equal(api.getInitialResidentTaxConfirmed(), false)
  await api.confirmResidentTax()
  const result = await api.getContextBaseline()
  assert.ok(result.ok)
  const { contextBudget, skills } = await api.listSkills()
  const listing = result.usage.sections.find(({ title }) => title === 'Skills')!
  assert.deepEqual(contextBudget.measured, {
    totalTokens: listing.rows.reduce((sum, row) => sum + (row.tokens ?? 0), 0),
    builtInTokens: listing.rows.find((row) => row.cells[1] === 'Built-in')!
      .tokens,
    strippedSkillIds: skills
      .filter(({ name }) =>
        ['qa-audit', 'anthropic-skills:meeting-notes'].includes(name)
      )
      .map(({ id }) => id),
    measuredAt: result.measuredAt
  })
  assert.equal(contextBudget.measured?.strippedSkillIds.length, 2)
  assert.equal(listing.rows.filter((row) => row.cells[2] === '< 20').length, 2)
  reset()
  assert.equal(api.getInitialResidentTaxConfirmed(), false)
  assert.equal((await api.listSkills()).contextBudget.measured, null)
})

test('refresh failure retains the last skill listing and folder switching clears it', async () => {
  const { api } = await createDemo({ scenario: 'context-refresh-unavailable' })
  assert.ok((await api.getContextBaseline()).ok)
  const measured = (await api.listSkills()).contextBudget.measured
  assert.ok(measured)
  assert.equal((await api.getContextBaseline()).ok, false)
  assert.deepEqual((await api.listSkills()).contextBudget.measured, measured)
  const alternative = (await api.getClaudeFolder()).options.find(
    ({ active }) => !active
  )!
  assert.equal((await api.chooseClaudeFolder(alternative.id)).outcome, 'chosen')
  assert.equal((await api.listSkills()).contextBudget.measured, null)
})

test('missing project scans retain cached projects and distinguish genuine warnings', async () => {
  const { api } = await createDemo({ scenario: 'projects-missing' })
  const result = await api.rescan()
  assert.equal(result.outcome, 'partial')
  const issues = result.sources.flatMap((source) => source.issues ?? [])
  assert.ok(issues.length > 0)
  assert.ok(issues.every((issue) => issue.code === 'project_missing'))
  const projects = await api.listProjects()
  assert.equal(Object.hasOwn(result, 'projects'), false)
  assert.equal(
    projects.find((project) => project.path === SAMPLE_PROJECT)!.status,
    'missing'
  )
  assert.equal(
    projects.find((project) => project.path === SAMPLE_PARENT)!.status,
    'available'
  )
  const mixed = await createDemo({ scenario: 'projects-missing-warning' })
  assert.equal((await mixed.api.listSkills()).scanSummary?.isStartup, true)
  mixed.reset()
  assert.equal((await mixed.api.listSkills()).scanSummary?.isStartup, true)
  const warning = await mixed.api.rescan()
  assert.equal(warning.isStartup, false)
  assert.ok(
    warning.sources.some((source) =>
      source.issues?.some((issue) => issue.code === 'permission_required')
    )
  )
})

test('rescans publish archive progress before finishing the matching run', async () => {
  const { api } = await createDemo({ actionDelayMs: 1 })
  assert.equal(typeof api.onScanProgress, 'function')
  const events: { type: string; id: number; source?: string }[] = []
  api.onScanStarted(({ id }) => events.push({ type: 'start', id }))
  const unsubscribe = api.onScanProgress(({ id, source }) => {
    events.push({ type: 'progress', id, source: source.name })
    source.name = 'Changed by subscriber'
  })
  api.onScanComplete(({ id }) => events.push({ type: 'finish', id }))
  const scan = api.rescan()
  const activity = (await api.listSkills()).scanActivity!
  const summary = await scan
  assert.deepEqual(events, [
    { type: 'start', id: activity.id },
    { type: 'progress', id: activity.id, source: 'scanClaudeSkillUsage' },
    { type: 'progress', id: activity.id, source: 'scanTranscripts' },
    { type: 'progress', id: activity.id, source: 'archiveTokens' },
    { type: 'progress', id: activity.id, source: 'scanPromptHistory' },
    { type: 'progress', id: activity.id, source: 'archivePrompts' },
    { type: 'finish', id: activity.id }
  ])
  assert.equal(summary.isStartup, false)
  assert.equal(summary.sources[2].name, 'archiveTokens')
  assert.equal((await api.listSkills()).scanActivity, null)
  unsubscribe()
  events.length = 0
  await api.rescan()
  assert.deepEqual(
    events.map((event) => event.type),
    ['start', 'finish']
  )
})

test('reset cancels archive progress and completion from a pending rescan', async () => {
  const { api, reset } = await createDemo({ actionDelayMs: 10 })
  assert.equal(typeof api.onScanProgress, 'function')
  let progressCount = 0
  const finishedIds: number[] = []
  api.onScanProgress(() => {
    progressCount += 1
  })
  api.onScanComplete(({ id }) => finishedIds.push(id))
  const scan = api.rescan()
  const pendingId = (await api.listSkills()).scanActivity!.id
  reset()
  await scan
  assert.equal(progressCount, 0)
  assert.ok(!finishedIds.includes(pendingId))
  assert.equal((await api.listSkills()).scanActivity, null)
})

test('usage history agrees with Activity and survives sample rescans and reset', async () => {
  const { api, reset } = await createDemo()
  assert.equal(typeof api.getUsageCalendar, 'function')
  assert.equal(typeof api.getUsageDay, 'function')
  const overview = await api.getUsageOverview()
  assert.ok(overview.tokens.last30d.tokens!.total > 0)
  const calendar = await api.getUsageCalendar(2026)
  const day = await api.getUsageDay('2026-10-08')
  assert.equal(
    day.count,
    calendar.days.find((row) => row.date === day.date)?.count
  )
  assert.equal(
    day.count,
    overview.activity.last7d.byDay.find((row) => row.date === day.date)?.count
  )
  day.count = -1
  calendar.days[0].count = -1
  assert.ok((await api.getUsageDay('2026-10-08')).count > 0)
  await api.rescan()
  reset()
  assert.equal((await api.getUsageCalendar(2026)).prompts, calendar.prompts)
  await assert.rejects(api.getUsageCalendar(2026.5), RangeError)
  await assert.rejects(api.getUsageDay('2026-02-30'), RangeError)
})

test('empty Usage has no archived activity or token totals', async () => {
  const { api } = await createDemo({ scenario: 'usage-empty' })
  assert.equal(typeof api.getUsageCalendar, 'function')
  assert.equal((await api.getUsageOverview()).tokens.last30d.tokens, null)
  assert.equal((await api.getUsageCalendar(2026)).prompts, 0)
})

test('plugin update progress identifies its install and unsubscribes after completion', async () => {
  const { api } = await createDemo()
  assert.equal(typeof api.onPluginUpdateProgress, 'function')
  const phases: string[] = []
  const input = {
    name: 'frontend',
    marketplace: 'team-tools',
    scope: 'user',
    projectPath: null
  } as const
  const unsubscribe = api.onPluginUpdateProgress((progress) => {
    assert.deepEqual(progress.input, input)
    phases.push(progress.phase)
  })
  assert.equal((await api.updatePlugin(input)).ok, true)
  assert.deepEqual(phases, ['marketplace', 'install', 'verify'])
  unsubscribe()
  await api.updatePlugin(input)
  assert.equal(phases.length, 3)
})

async function createDemo(options: Record<string, unknown> = {}) {
  let module
  try {
    module = await import('./api.ts')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ERR_MODULE_NOT_FOUND')
      throw error
    assert.fail('The browser sample API has not been implemented.')
  }
  return module.createDemoApi({
    now: new Date('2026-10-09T18:00:00Z'),
    actionDelayMs: 0,
    ...options
  })
}

test('inventory snapshots cannot mutate the next API response', async () => {
  const { api } = await createDemo()
  const first = await api.listSkills()
  assert.ok(first.skills.length >= 12)
  first.skills[0].name = 'changed by caller'
  assert.notEqual((await api.listSkills()).skills[0].name, 'changed by caller')
})

test('budget excludes project, disabled, and user-only listings in separate buckets', async () => {
  const { api } = await createDemo()
  const { skills, contextBudget } = await api.listSkills()
  const eligible = skills.filter((skill) => skill.source_type !== 'project')
  assert.equal(
    contextBudget.used,
    eligible
      .filter(
        (skill) => skill.disabled_reason === null && skill.model_invocable === 1
      )
      .reduce((sum, skill) => sum + skill.est_listing_tokens, 0)
  )
  assert.equal(
    contextBudget.excludedCount,
    eligible.filter((skill) => skill.disabled_reason !== null).length
  )
  assert.equal(
    contextBudget.userInvocableOnlyCount,
    eligible.filter(
      (skill) => skill.disabled_reason === null && skill.model_invocable === 0
    ).length
  )
  assert.ok(contextBudget.excludedCount > 0)
  assert.ok(contextBudget.userInvocableOnlyCount > 0)
})

test('plugin actions affect only the selected install and refresh the skill budget at user scope', async () => {
  const { api } = await createDemo()
  const input = {
    name: 'frontend',
    marketplace: 'team-tools',
    scope: 'project',
    projectPath: SAMPLE_PROJECT
  } as const
  const before = await api.listSkills()
  assert.equal((await api.disablePlugin(input)).ok, true)
  const detail = await api.getPluginDetail('frontend', 'team-tools')
  assert.equal(
    detail?.plugin.installs.find((install) => install.scope === 'project')
      ?.disabled_reason,
    'plugin'
  )
  assert.equal(
    detail?.plugin.installs.find((install) => install.scope === 'user')
      ?.disabled_reason,
    null
  )
  assert.equal(
    (await api.listSkills()).contextBudget.used,
    before.contextBudget.used
  )
  assert.equal(
    (await api.disablePlugin({ ...input, scope: 'user', projectPath: null }))
      .ok,
    true
  )
  const after = await api.listSkills()
  assert.ok(after.contextBudget.used < before.contextBudget.used)
  assert.ok(
    after.skills
      .filter((skill) => skill.plugin_name === 'frontend@team-tools')
      .every((skill) => skill.disabled_reason === 'plugin')
  )
})

test('unknown project installs reject actions until the sample repository is granted', async () => {
  const { api } = await createDemo()
  const input = {
    name: 'docs',
    marketplace: 'community',
    scope: 'local',
    projectPath: ADDITIONAL_PROJECT
  } as const
  assert.equal((await api.disablePlugin(input)).ok, false)
  await api.pickAndAddFolders()
  assert.equal((await api.disablePlugin(input)).ok, true)
  await api.revokeAllowedPath(input.projectPath)
  assert.equal((await api.enablePlugin(input)).ok, false)
})

test('uninstall preserves recorded usage and resolves the removed skill as missing', async () => {
  const { api } = await createDemo()
  const before = await api.getUsageOverview()
  await api.uninstallPlugin({
    name: 'commit',
    marketplace: 'team-tools',
    scope: 'user',
    projectPath: null
  })
  assert.equal(await api.getPluginDetail('commit', 'team-tools'), null)
  const after = await api.getUsageOverview()
  assert.equal(
    after.skills.last30d.invocationCount,
    before.skills.last30d.invocationCount
  )
  const removed = after.skills.last30d.bySkill.find(
    (row) => row.skillName === 'commit:commit'
  )
  assert.equal(removed?.resolution, 'missing')
  assert.equal(removed?.skillId, null)
})

test('scan subscriptions unsubscribe cleanly and reset restores sample state', async () => {
  const demo = await createDemo()
  let updates = 0
  const unsubscribe = demo.api.onScanComplete(() => updates++)
  await demo.api.rescan()
  assert.equal(updates, 1)
  unsubscribe()
  await demo.api.rescan()
  assert.equal(updates, 1)
  await demo.api.disablePlugin({
    name: 'commit',
    marketplace: 'team-tools',
    scope: 'user',
    projectPath: null
  })
  demo.reset()
  assert.equal(
    (await demo.api.getPluginDetail('commit', 'team-tools'))?.plugin
      .disabled_reason,
    null
  )
})

test('usage windows reconcile chart, effort, attribution, and invocation drilldown totals', async () => {
  const { api } = await createDemo()
  const overview = await api.getUsageOverview()
  for (const key of ['last24h', 'last7d', 'last30d'] as const) {
    const activity = overview.activity[key]
    assert.equal(
      activity.byDay.reduce((sum, day) => sum + day.count, 0),
      activity.prompts
    )
    assert.equal(
      activity.byHour.reduce((sum, value) => sum + value, 0),
      activity.prompts
    )
    const models = overview.models[key]
    assert.equal(
      models.matrix.reduce((sum, row) => sum + row.total, 0),
      models.turnCount
    )
    assert.equal(
      models.byEffort.reduce((sum, row) => sum + row.turnCount, 0),
      models.turnCount
    )
    assert.equal(
      models.byModel.reduce((sum, row) => sum + row.outputTokens, 0),
      models.outputTokens
    )
    const skills = overview.skills[key]
    assert.equal(
      (
        await api.getUsageSkillInvocations({
          startAt: skills.startAt,
          endAt: skills.endAt
        })
      ).length,
      skills.invocationCount
    )
    assert.equal(
      skills.trend.reduce((sum, bucket) => sum + bucket.count, 0),
      skills.invocationCount
    )
    assert.equal(
      skills.attribution.rows.reduce(
        (sum, row) => sum + row.estimatedCostCents,
        0
      ),
      skills.attribution.totalEstimatedCostCents
    )
    const cost = overview.cost?.[key]
    assert.ok(cost)
    assert.equal(
      Math.round(cost.byDay.reduce((sum, day) => sum + day.costUsd, 0) * 100),
      Math.round(cost.totalCostUsd * 100)
    )
    assert.equal(
      Math.round(cost.totalCostUsd * 100),
      skills.attribution.totalEstimatedCostCents
    )
  }
})

test('invalid action identities and malformed invocation windows fail at the boundary', async () => {
  const { api } = await createDemo()
  assert.equal(
    (
      await api.enablePlugin({
        name: 'missing',
        marketplace: 'missing',
        scope: 'user',
        projectPath: null
      })
    ).ok,
    false
  )
  await assert.rejects(
    () =>
      api.getUsageSkillInvocations({ startAt: 'invalid', endAt: 'invalid' }),
    /window/i
  )
  assert.equal(await api.openSkill(-1), null)
})

test('all file statuses and frontend metadata are available through real API responses', async () => {
  const { api } = await createDemo()
  const skills = (await api.listSkills()).skills
  const skill = skills.find((row) => row.name === 'code-review')
  assert.ok(skill)
  const detail = await api.openSkillMeta(skill.id)
  assert.ok(detail?.skillMdContent?.includes('metadata:'))
  const files = await api.openSkill(skill.id)
  assert.deepEqual(
    [...new Set(files?.files.map((file) => file.status))].sort(),
    ['ok', 'preview_limit', 'too_large', 'unreadable']
  )
})

test('a failed sample action leaves installation state intact and releases the pending lock', async () => {
  const { createDemoApi } = await import('./api.ts')
  const { api } = createDemoApi({ actionDelayMs: 0, scenario: 'action-error' })
  const input = {
    name: 'commit',
    marketplace: 'team-tools',
    scope: 'user' as const,
    projectPath: null
  }
  const before = await api.getPluginDetail(input.name, input.marketplace)
  assert.equal((await api.disablePlugin(input)).ok, false)
  assert.equal((await api.updatePlugin(input)).ok, false)
  assert.deepEqual(
    await api.getPluginDetail(input.name, input.marketplace),
    before
  )
})

test('a partial scan identifies its incomplete sample source', async () => {
  const { createDemoApi } = await import('./api.ts')
  const { api } = createDemoApi({ actionDelayMs: 0, scenario: 'scan-partial' })
  const summary = await api.rescan()
  assert.equal(summary.outcome, 'partial')
  assert.ok(summary.sources.some((source) => source.status === 'partial'))
})

test('reset cancels a pending action without unlocking a newer action', async () => {
  const { createDemoApi } = await import('./api.ts')
  const { api, reset } = createDemoApi({ actionDelayMs: 20 })
  const commit = {
    name: 'commit',
    marketplace: 'team-tools',
    scope: 'user' as const,
    projectPath: null
  }
  const workflow = {
    name: 'workflow',
    marketplace: 'claude-plugins-official',
    scope: 'user' as const,
    projectPath: null
  }
  const abandoned = api.disablePlugin(commit)
  reset()
  const current = api.enablePlugin(workflow)
  assert.equal((await abandoned).ok, false)
  assert.equal((await api.updatePlugin(commit)).ok, false)
  assert.equal((await current).ok, true)
  assert.equal(
    (await api.getPluginDetail(commit.name, commit.marketplace))?.plugin
      .installs[0].disabled_reason,
    null
  )
  assert.equal(
    (await api.getPluginDetail(workflow.name, workflow.marketplace))?.plugin
      .installs[0].disabled_reason,
    null
  )
})

test('listProjects returns the project catalog and tracks folder additions/revocations', async () => {
  const { api } = await createDemo()
  const initialProjects = await api.listProjects()
  assert.ok(initialProjects.length >= 4)
  assert.ok(
    initialProjects.some(
      (p) => p.path === SAMPLE_PROJECT && p.kind === 'repository'
    )
  )
  assert.ok(initialProjects.some((p) => p.path === EMPTY_PROJECT))

  await api.pickAndAddFolders()
  const withAdded = await api.listProjects()
  assert.ok(withAdded.some((p) => p.path === ADDITIONAL_PROJECT))

  await api.revokeAllowedPath(ADDITIONAL_PROJECT)
  const afterRevoke = await api.listProjects()
  assert.ok(!afterRevoke.some((p) => p.path === ADDITIONAL_PROJECT))
})

test('partial scan exposes actionable scan issues and affected paths', async () => {
  const { createDemoApi } = await import('./api.ts')
  const { api } = createDemoApi({ actionDelayMs: 0, scenario: 'scan-partial' })
  const summary = await api.rescan()
  assert.equal(summary.outcome, 'partial')
  const sourceWithIssue = summary.sources.find(
    (source) => source.issues && source.issues.length > 0
  )
  assert.ok(sourceWithIssue)
  assert.equal(sourceWithIssue?.issues?.[0].code, 'permission_required')
})

test('scan-failed scenario returns a failed scan outcome', async () => {
  const { createDemoApi } = await import('./api.ts')
  const { api } = createDemoApi({ actionDelayMs: 0, scenario: 'scan-failed' })
  const summary = await api.rescan()
  assert.equal(summary.outcome, 'failed')
  assert.equal(
    summary.sources.find((source) => source.name === 'scanTranscripts')?.status,
    'failed'
  )
})

test('listProjects handles empty and availability diagnostic scenarios', async () => {
  const { createDemoApi } = await import('./api.ts')
  const empty = createDemoApi({
    actionDelayMs: 0,
    scenario: 'projects-empty'
  }).api
  assert.deepEqual(await empty.listProjects(), [])

  const unavailable = createDemoApi({
    actionDelayMs: 0,
    scenario: 'projects-unavailable'
  }).api
  const unavailList = await unavailable.listProjects()
  assert.ok(unavailList.length > 0)
  assert.ok(unavailList.every((p) => p.status === 'unavailable'))

  const missing = createDemoApi({
    actionDelayMs: 0,
    scenario: 'projects-missing'
  }).api
  const missingList = await missing.listProjects()
  assert.ok(missingList.length > 0)
  assert.deepEqual(
    missingList.filter((p) => p.status === 'missing').map((p) => p.path),
    [SAMPLE_PROJECT]
  )

  const needsAccess = createDemoApi({
    actionDelayMs: 0,
    scenario: 'projects-needs-access'
  }).api
  const needsAccessList = await needsAccess.listProjects()
  assert.ok(needsAccessList.length > 0)
  assert.ok(needsAccessList.every((p) => p.status === 'needs_access'))
})

test('the sample grants a parent folder whose repositories are labeled relative to it', async () => {
  const { api } = await createDemo()
  assert.deepEqual(
    (await api.listAllowedPaths()).map((folder) => folder.path),
    [SAMPLE_PARENT]
  )
  const projects = await api.listProjects()
  assert.ok(
    projects.some(
      (project) => project.path === SAMPLE_PARENT && project.kind === 'folder'
    )
  )
  assert.ok(
    projects.every((project) =>
      isWithinProjectPath(project.path, SAMPLE_PARENT)
    )
  )
  assert.ok(projects.every((project) => !project.path.includes('/')))
})

test('parent folder revocation removes nested child projects and skills', async () => {
  const { api } = await createDemo()
  await api.revokeAllowedPath(SAMPLE_PARENT)
  const projects = await api.listProjects()
  assert.ok(!projects.some((p) => p.path === SAMPLE_PROJECT))
  assert.ok(!projects.some((p) => p.path === NESTED_PROJECT))
  const skills = (await api.listSkills()).skills
  assert.ok(!skills.some((s) => s.project_root === SAMPLE_PROJECT))
})

test('a user install disabled alongside an enabled project install keeps shared skills available', async () => {
  const { api } = await createDemo()
  await api.disablePlugin({
    name: 'frontend',
    marketplace: 'team-tools',
    scope: 'user',
    projectPath: null
  })
  const skills = (await api.listSkills()).skills.filter(
    (skill) => skill.plugin_name === 'frontend@team-tools'
  )
  assert.ok(skills.length > 0)
  assert.ok(skills.every((skill) => skill.disabled_reason === null))
})

test('uninstalling one version removes its skills while preserving the other install', async () => {
  const { api } = await createDemo()
  await api.uninstallPlugin({
    name: 'frontend',
    marketplace: 'team-tools',
    scope: 'user',
    projectPath: null
  })
  const detail = await api.getPluginDetail('frontend', 'team-tools')
  assert.deepEqual(
    detail?.skills.map((skill) => skill.name),
    ['frontend:design']
  )
  assert.equal(detail?.plugin.skill_count, 1)
  assert.equal(detail?.plugin.installs[0].scope, 'project')
})

test('granting a parent absorbs its separately granted repository, so revoking the parent removes both', async () => {
  const { api } = await createDemo()
  const child = await api.pickAndAddFolders()
  assert.deepEqual(child.skipped, [])
  const parent = await api.pickAndAddFolders()
  assert.deepEqual(
    parent.folders.map((folder) => folder.path),
    [SAMPLE_PARENT, ADDITIONAL_PARENT]
  )
  assert.deepEqual(parent.skipped, [])
  assert.ok(
    (await api.listProjects()).some(
      (project) =>
        project.path === ADDITIONAL_PARENT && project.kind === 'folder'
    )
  )
  await api.revokeAllowedPath(ADDITIONAL_PARENT)
  const projects = await api.listProjects()
  assert.ok(!projects.some((project) => project.path === ADDITIONAL_PROJECT))
  assert.ok(!projects.some((project) => project.path === ADDITIONAL_PARENT))
  assert.equal(
    (await api.listSkills()).skills.filter(
      (skill) => skill.project_root === SAMPLE_PROJECT
    ).length,
    4
  )
})

test('cost windows flag an estimated lineage only where its session contributes', async () => {
  const exact = await (await createDemo()).api.getUsageOverview()
  assert.equal(exact.cost?.last30d.hasEstimatedCost, false)
  assert.ok(exact.cost?.last30d.byDay.every((day) => !day.hasEstimatedCost))

  const { createDemoApi } = await import('./api.ts')
  const estimated = await createDemoApi({
    actionDelayMs: 0,
    scenario: 'cost-estimated'
  }).api.getUsageOverview()
  const window = estimated.cost!.last30d
  assert.equal(window.hasEstimatedCost, true)
  const flaggedDays = window.byDay.filter((day) => day.hasEstimatedCost)
  assert.ok(flaggedDays.length >= 1 && flaggedDays.length < window.byDay.length)
  assert.ok(
    estimated.cost!.last24h.byHourChronological.some(
      (hour) => hour.hasEstimatedCost
    )
  )
  assert.equal(window.totalCostUsd, exact.cost!.last30d.totalCostUsd)
})

test('the preview reports the pinned version and a sample home outside the sample projects', async () => {
  const { api } = await createDemo()
  assert.equal(api.getVersion(), provenance.version)
  const home = api.getHomePath()
  assert.equal(home, SAMPLE_HOME)
  assert.ok(!isWithinProjectPath(SAMPLE_PARENT, home))
  assert.ok(!isWithinProjectPath(ADDITIONAL_PARENT, home))
})

test('the welcome stays closed on load unless a scenario asks for it', async () => {
  const { createDemoApi } = await import('./api.ts')
  assert.equal(
    createDemoApi({ actionDelayMs: 0 }).api.getInitialOnboarding(),
    false
  )
  const welcome = createDemoApi({ actionDelayMs: 0, scenario: 'onboarding' })
  assert.equal(welcome.api.getInitialOnboarding(), true)
  await welcome.api.setOnboardingDone()
})

test('updates are unsupported in the browser while the automatic-check preference still works', async () => {
  const notices: string[] = []
  const { createDemoApi } = await import('./api.ts')
  const sample = createDemoApi({
    actionDelayMs: 0,
    onNotice: (message) => notices.push(message)
  })
  const { api } = sample
  assert.deepEqual(await api.getUpdateState(), {
    status: 'unsupported',
    version: null,
    detail: null,
    autoCheck: true
  })
  const pushed: boolean[] = []
  const unsubscribe = api.onUpdateState((state) => pushed.push(state.autoCheck))
  await api.setAutoUpdateCheck(false)
  assert.equal((await api.getUpdateState()).autoCheck, false)
  assert.deepEqual(pushed, [false])
  await assert.rejects(
    () => api.setAutoUpdateCheck('yes' as unknown as boolean),
    /boolean/i
  )
  unsubscribe()
  await api.setAutoUpdateCheck(true)
  assert.deepEqual(pushed, [false])
  await api.checkForUpdates()
  assert.match(notices.at(-1)!, /github\.com/i)
  await api.setAutoUpdateCheck(false)
  sample.reset()
  assert.equal((await api.getUpdateState()).autoCheck, true)
})

test('switching a Claude Code folder isolates sample usage and Reset restores the default', async () => {
  const sample = await createDemo()
  const { api } = sample
  assert.equal(typeof api.getClaudeFolder, 'function')
  const initial = await api.getClaudeFolder()
  const originalTokens = (await api.getUsageOverview()).tokens.last30d.tokens
    ?.total
  const alternate = initial.options.find(
    (option) => option.id === 'home:.claude-work'
  )!
  const states: string[] = []
  const unsubscribe = api.onClaudeFolderState(({ state }) => states.push(state))
  assert.equal((await api.chooseClaudeFolder(alternate.id)).outcome, 'chosen')
  assert.equal((await api.getClaudeFolder()).path, alternate.path)
  assert.deepEqual(states, ['switching', 'ok'])
  assert.notEqual(
    (await api.getUsageOverview()).tokens.last30d.tokens?.total,
    originalTokens
  )
  sample.reset()
  assert.deepEqual(await api.getClaudeFolder(), initial)
  assert.equal(
    (await api.getUsageOverview()).tokens.last30d.tokens?.total,
    originalTokens
  )
  unsubscribe()
})

test('What’s New replays the shipped release without opening over the sample by default', async () => {
  const { api } = await createDemo()
  assert.equal(typeof api.getInitialWhatsNew, 'function')
  assert.deepEqual(api.getInitialWhatsNew().unseen, [])
  assert.equal(api.getInitialWhatsNew().latest?.version, '0.6.4')
  assert.deepEqual(
    api.getInitialWhatsNew().latest?.highlights.map(({ action }) => action),
    [{ kind: 'section', section: 'skills' }]
  )
})

test('hiding a discovered repository changes inventory visibility and preserves grants and Usage', async () => {
  const { api } = await createDemo()
  const grants = await api.listAllowedPaths()
  const history = await api.getUsageOverview()
  const before = await api.listSkills()
  assert.ok(
    before.skills.some(({ project_root }) => project_root === SAMPLE_PROJECT)
  )
  assert.deepEqual(await api.hideProject(SAMPLE_PROJECT), [SAMPLE_PROJECT])
  assert.ok(
    !(await api.listProjects()).some(({ path }) => path === SAMPLE_PROJECT)
  )
  assert.ok(
    !(await api.listSkills()).skills.some(
      ({ project_root }) => project_root === SAMPLE_PROJECT
    )
  )
  assert.ok(
    !(await api.listPlugins()).some(({ installs }) =>
      installs.some(({ project_path }) => project_path === SAMPLE_PROJECT)
    )
  )
  assert.ok(
    !(await api.listMcpServers()).servers.some(({ projectPaths }) =>
      projectPaths.includes(SAMPLE_PROJECT)
    )
  )
  assert.deepEqual(await api.listAllowedPaths(), grants)
  assert.deepEqual(await api.getUsageOverview(), history)
  await assert.rejects(
    api.hideProject(`${SAMPLE_PROJECT}\\unknown`),
    /Unknown sample project/
  )
  assert.deepEqual(await api.showProject(SAMPLE_PROJECT), [])
  assert.deepEqual((await api.listSkills()).skills, before.skills)
})

test('targeted folder picking grants the requested project and shows it again if hidden', async () => {
  const { api } = await createDemo()
  const initialGrants = await api.listAllowedPaths()
  assert.deepEqual(await api.hideProject(ADDITIONAL_PROJECT), [
    ADDITIONAL_PROJECT
  ])
  assert.deepEqual(await api.listAllowedPaths(), initialGrants)
  assert.ok(
    !(await api.listProjects()).some(({ path }) => path === ADDITIONAL_PROJECT)
  )

  const grant = await api.pickAndAddFolders(ADDITIONAL_PROJECT)
  assert.ok(grant.folders.some(({ path }) => path === ADDITIONAL_PROJECT))
  assert.deepEqual(await api.listHiddenProjects(), [])
  assert.ok(
    (await api.listProjects()).some(({ path }) => path === ADDITIONAL_PROJECT)
  )
})

test('MCP server inventory and detail share synthetic call counts and redact fixture settings', async () => {
  const { api } = await createDemo()
  assert.equal(typeof api.listMcpServers, 'function')
  const list = await api.listMcpServers()
  const row = list.servers.find((server) => server.name === 'workspace-docs')!
  assert.deepEqual(row.scopes, ['local', 'project', 'user'])
  const detail = (await api.getMcpServerDetail(row.id))!
  assert.deepEqual(detail.server, row)
  assert.equal(
    detail.tools.reduce((calls, tool) => calls + tool.calls, 0),
    row.calls
  )
  assert.ok(row.errors > 0 && row.denied > 0)
  assert.equal(detail.declarations[0].location, 'docs.example.invalid')
  assert.deepEqual(detail.declarations[0].headers, [
    { name: 'Authorization', literal: false }
  ])
  assert.equal(detail.definitionTokens, null)
  assert.ok((await api.getContextBaseline()).ok)
  assert.ok((await api.getMcpServerDetail(row.id))!.definitionTokens)
  assert.equal(await api.getMcpServerDetail('unknown'), null)
})

const sampleMcpAdd = {
  name: 'sample-search',
  scope: 'user',
  projectPath: null,
  transport: 'http',
  command: '',
  args: [],
  url: 'https://service.example.invalid/connect?token=sample-secret',
  env: [],
  headers: [{ name: 'Authorization', value: 'Bearer sample-secret' }]
} as const

test('adding a sample MCP server exposes only redacted configuration details', async () => {
  const { api, reset } = await createDemo()
  const input = structuredClone(sampleMcpAdd)
  const result = await api.addMcpServer({
    ...input,
    args: [],
    env: [],
    headers: [...input.headers]
  })
  assert.ok(result.ok)
  const detail = await api.getMcpServerDetail(result.serverId)
  assert.equal(detail?.declarations[0].location, 'service.example.invalid')
  assert.deepEqual(detail?.declarations[0].headers, [
    { name: 'Authorization', literal: true }
  ])
  assert.ok(!JSON.stringify({ result, detail }).includes('sample-secret'))
  assert.equal(
    (
      await api.addMcpServer({
        ...input,
        args: [],
        env: [],
        headers: [...input.headers]
      })
    ).ok,
    false
  )
  reset()
  assert.equal(await api.getMcpServerDetail(result.serverId), null)
})

test('project MCP Add rejects literal credentials and accepts references with a precedence note', async () => {
  const { api } = await createDemo()
  const input = {
    ...sampleMcpAdd,
    name: 'workspace-docs',
    scope: 'project' as const,
    projectPath: API_PROJECT,
    url: 'https://service.example.invalid/connect',
    args: [],
    env: [],
    headers: [...sampleMcpAdd.headers]
  }
  const refused = await api.addMcpServer(input)
  assert.ok(!refused.ok)
  assert.match(refused.error, /\.mcp\.json/)
  const added = await api.addMcpServer({
    ...input,
    headers: [{ name: 'Authorization', value: 'Bearer ${API_KEY}' }]
  })
  assert.ok(added.ok && 'message' in added)
  assert.match(
    added.message,
    /takes precedence|takes priority|pending approval/
  )
  const detail = await api.getMcpServerDetail(added.serverId)
  assert.ok(
    detail?.declarations.some(
      ({ projectPath, approval }) =>
        projectPath === API_PROJECT && approval === 'pending'
    )
  )
})

test('a zero-call connector discovered by the general check can complete sign-in', async () => {
  const { api, reset } = await createDemo()
  const ref = {
    serverId: 'connector:claude_ai_Tasks',
    scope: null,
    projectPath: null
  }
  assert.equal((await api.loginMcpServer(ref)).ok, false)
  await api.confirmMcpCheck()
  assert.ok((await api.checkMcpConnections()).ok)
  const discovered = (await api.listMcpServers()).servers.find(
    ({ id }) => id === ref.serverId
  )
  assert.equal(discovered?.calls, 0)
  assert.ok((await api.loginMcpServer(ref)).ok)
  assert.ok((await api.checkMcpSignIn(ref)).ok)
  const detail = await api.getMcpServerDetail(ref.serverId)
  assert.equal(detail?.server.liveStatus?.status, 'connected')
  reset()
  assert.equal((await api.checkMcpSignIn(ref)).ok, false)
})

test('Claude Code’s counter stands in for a skill Megatron never saw used', async () => {
  const { api } = await createDemo()
  const { skills, usesSince } = await api.listSkills()
  const releaseCheck = skills.find(({ name }) => name === 'release-check')!
  assert.equal(releaseCheck.total_invocations, 0)
  assert.ok(releaseCheck.claude_usage_count! > 0)
  assert.ok(
    usesSince &&
      releaseCheck.claude_last_used_at &&
      releaseCheck.claude_last_used_at < usesSince
  )
  const unused = skills.find(({ name }) => name === 'refactor')!
  assert.equal(unused.claude_usage_count, null)
})

test('Claude Code’s counter needs a unique name and never adds to Megatron’s count', async () => {
  const { api } = await createDemo()
  const { skills } = await api.listSkills()
  const grillMe = skills.find(({ name }) => name === 'grill-me')!
  assert.ok(grillMe.claude_usage_count! > 0)
  assert.equal(
    grillMe.total_invocations,
    (await api.openSkillHistory(grillMe.id)).length
  )
  for (const row of skills.filter(({ name }) => name === 'code-review'))
    assert.equal(row.claude_usage_count, null)
})

test('a pruned invocation contributes once to inventory and recent Skills Usage without a prompt or branch', async () => {
  const { api } = await createDemo()
  const { skills, usesSince } = await api.listSkills()
  const skill = skills.find(({ name }) => name === 'code-review')!
  const log = await api.openSkillHistory(skill.id)
  const archived = log.filter(
    ({ transcript_pruned }) => transcript_pruned === 1
  )
  assert.equal(archived.length, 1)
  assert.equal(archived[0].preceding_user_text, '')
  assert.equal(archived[0].git_branch, null)
  assert.equal(skill.total_invocations, log.length)
  assert.ok(usesSince && usesSince < archived[0].invoked_at)
  const { skills: usage } = await api.getUsageOverview()
  const window = usage.last7d
  const records = await api.getUsageSkillInvocations({
    startAt: window.startAt,
    endAt: window.endAt
  })
  assert.equal(
    records.filter(
      ({ skillName, transcript_pruned }) =>
        skillName === 'code-review' && transcript_pruned === 1
    ).length,
    1
  )
  assert.equal(window.invocationCount, records.length)
  assert.ok(window.unpricedInvocationCount >= 1)
})

test('Resident tax consent is independent of MCP check consent and resets with the preview', async () => {
  const { api, reset } = await createDemo()
  await api.confirmMcpCheck()
  assert.equal(api.getInitialResidentTaxConfirmed(), false)
  await api.confirmResidentTax()
  assert.equal(api.getInitialResidentTaxConfirmed(), true)
  reset()
  assert.equal(api.getInitialResidentTaxConfirmed(), false)
})

test('MCP checks require confirmation and keep discoveries and statuses in the sample session', async () => {
  const { api, reset } = await createDemo()
  assert.equal((await api.checkMcpConnections()).ok, false)
  await api.confirmMcpCheck()
  assert.equal((await api.checkMcpConnections()).ok, true)
  const discovered = (await api.listMcpServers()).servers.find(
    ({ name }) => name === 'claude.ai Tasks'
  )
  assert.equal(discovered?.liveStatus?.status, 'needs_auth')
  reset()
  assert.equal(api.getInitialMcpCheckConfirmed(), false)
  assert.equal((await api.listMcpServers()).lastCheckedAt, null)
  assert.ok(
    !(await api.listMcpServers()).servers.some(
      ({ id }) => id === discovered?.id
    )
  )
})

test('MCP declarations can be removed or signed out only in an eligible scope', async () => {
  const { api } = await createDemo()
  const ref = {
    serverId: 'configured:workspace-docs',
    projectPath: SAMPLE_PROJECT,
    scope: 'local' as const
  }
  assert.equal((await api.logoutMcpServer(ref)).ok, true)
  assert.equal(
    (await api.getMcpServerDetail(ref.serverId))?.projectStatuses[0]?.status,
    'needs_auth'
  )
  assert.equal((await api.removeMcpServer(ref)).ok, true)
  assert.equal((await api.removeMcpServer(ref)).ok, false)
  assert.deepEqual(
    (await api.getMcpServerDetail(ref.serverId))?.server.scopes,
    ['project', 'user']
  )
  const ungranted = {
    ...ref,
    serverId: 'configured:review-helper',
    projectPath: ADDITIONAL_PROJECT
  }
  assert.equal((await api.removeMcpServer(ungranted)).ok, false)
})

test('Signing out of a user MCP server does not discover connectors or run a general check', async () => {
  const { api } = await createDemo()
  assert.equal(
    (
      await api.logoutMcpServer({
        serverId: 'configured:workspace-docs',
        scope: 'user',
        projectPath: null
      })
    ).ok,
    true
  )
  const { servers, lastCheckedAt } = await api.listMcpServers()
  assert.equal(lastCheckedAt, null)
  assert.ok(!servers.some(({ name }) => name === 'claude.ai Tasks'))
  assert.equal(
    servers.find(({ name }) => name === 'workspace-docs')?.liveStatus?.status,
    'needs_auth'
  )
})

test('MCP Usage counts periods, shared prefixes, refusals and result sizes consistently', async () => {
  const { api } = await createDemo()
  const { last24h, last7d, last30d } = await api.getUsageMcp()
  assert.deepEqual([last24h.calls, last7d.calls, last30d.calls], [6, 13, 17])
  assert.equal(last30d.ambiguousCalls, 1)
  assert.equal(
    last30d.byServer.reduce((total, row) => total + row.calls, 0),
    16
  )
  assert.equal(
    last30d.byProject.reduce((total, row) => total + row.count, 0),
    17
  )
  assert.equal(
    last30d.trend.reduce((total, row) => total + row.count, 0),
    17
  )
  const docs = last30d.byServer.find(
    ({ id }) => id === 'configured:workspace-docs'
  )!
  assert.equal(docs.errorRate, 1 / 11)
  assert.equal(docs.denied, 1)
  assert.ok(docs.resultTokens > 0)
  assert.equal(
    (await api.getMcpServerDetail(docs.id))?.server.calls,
    docs.calls
  )
})

test('Resetting sample project choices preserves the declarations approved in settings', async () => {
  const { api } = await createDemo()
  assert.equal((await api.resetMcpProjectChoices(SAMPLE_PROJECT)).ok, true)
  const result = (await api.getMcpServerDetail('configured:workspace-docs'))!
  assert.equal(
    result.declarations.find(({ scope }) => scope === 'project')?.approval,
    'pending'
  )
  const settings = (await api.getMcpServerDetail(
    'configured:workspace-metrics'
  ))!
  assert.equal(settings.declarations[0].approval, 'approved')
})

test('Reset sample stops a pending MCP action from mutating the restored fixture', async () => {
  const { api, reset } = await createDemo({ actionDelayMs: 10 })
  const id = 'configured:build-preview'
  const pending = api.removeMcpServer({
    serverId: id,
    scope: 'project',
    projectPath: SAMPLE_PROJECT
  })
  reset()
  assert.equal((await pending).ok, false)
  assert.ok(await api.getMcpServerDetail(id))
})

test('a linked sample skill reports its target and regular skills have no link', async () => {
  const { api } = await createDemo()
  const { skills } = await api.listSkills()
  const linked = skills.find(({ name }) => name === 'synced-brief')!
  assert.equal(
    (await api.openSkillMeta(linked.id))?.linkTarget,
    'C:\\Users\\demo\\.agents\\skills\\synced-brief'
  )
  assert.equal(
    (
      await api.openSkillMeta(
        skills.find(({ name }) => name === 'code-review')!.id
      )
    )?.linkTarget,
    null
  )
})

test('worktree usage rolls into its Canonical Checkout and leaves inventory at the checkout', async () => {
  const { api } = await createDemo({ scenario: 'worktree' })
  const worktreePath = 'C:\\Dev\\web-app-review'
  const { locations, projects } = await api.getUsageProjects()
  const checkout = projects.find((project) => project.path === SAMPLE_PROJECT)
  const worktree = locations.find((location) => location.path === worktreePath)
  assert.equal(worktree?.worktree, true)
  assert.equal(worktree?.linkedTo, checkout?.id)
  assert.ok(
    (await api.listProjects()).every((project) => project.path !== worktreePath)
  )
  const skill = (await api.listSkills()).skills.find(
    (row) => row.name === 'design-system' && row.project_root === SAMPLE_PROJECT
  )!
  assert.ok(
    (await api.openSkillHistory(skill.id)).some(
      (record) => record.cwd === worktreePath
    ),
    'The checkout skill retains the worktree invocation.'
  )
  assert.ok(
    (await api.getUsageOverview()).tokens.last30d.byProject.every(
      (entry) => entry.key !== worktreePath
    )
  )
})

test('plugin details carry one component row per declaring install, in the desktop query order', async () => {
  const { api } = await createDemo()
  for (const plugin of await api.listPlugins()) {
    const detail = (await api.getPluginDetail(plugin.name, plugin.marketplace))!
    const installPaths = plugin.installs.map((install) => install.install_path)
    const rows = detail.components.map(
      (component) =>
        `${component.kind}\0${component.name}\0${component.install_path}`
    )
    assert.equal(new Set(rows).size, rows.length)
    assert.deepEqual(rows, rows.toSorted())
    for (const component of detail.components) {
      assert.ok(installPaths.includes(component.install_path))
      if (component.kind === 'hook') assert.equal(component.detail, null)
      if (component.kind === 'mcp')
        assert.match(component.detail ?? '', /^(stdio|http|sse) · [\w.-]+$/)
    }
  }
  const frontend = (await api.getPluginDetail('frontend', 'team-tools'))!
  assert.deepEqual(
    [...new Set(frontend.components.map((component) => component.kind))],
    ['agent', 'command', 'lsp', 'mcp']
  )
  // Two installs at different versions each carry the shared components; the
  // renderer's scopePluginDetail keeps the installs in view and lists each once.
  assert.equal(
    new Set(frontend.components.map((component) => component.install_path))
      .size,
    2
  )
  const empty = (await api.getPluginDetail('frontend', 'community'))!
  assert.deepEqual(empty.components, [])
})

test('plugin contents follow an install to its updated version', async () => {
  const { api } = await createDemo()
  await api.updatePlugin({
    name: 'frontend',
    marketplace: 'team-tools',
    scope: 'user',
    projectPath: null
  })
  const paths = new Set(
    (await api.getPluginDetail('frontend', 'team-tools'))!.components.map(
      (component) => component.install_path.split('\\').at(-1)
    )
  )
  assert.deepEqual([...paths].sort(), ['1.2.0', '1.5.0'])
})

test('a pick inside a granted parent is skipped and reports the covering grant', async () => {
  const { api } = await createDemo()
  await api.pickAndAddFolders()
  await api.pickAndAddFolders()
  const result = await api.pickAndAddFolders()
  assert.deepEqual(result.skipped, [
    { path: ADDITIONAL_PROJECT, coveredBy: ADDITIONAL_PARENT }
  ])
  assert.deepEqual(
    result.folders.map((folder) => folder.path),
    [SAMPLE_PARENT, ADDITIONAL_PARENT]
  )
})

test('narrowing a parent keeps one chosen repository and drops everything else inside it', async () => {
  const { api } = await createDemo()
  const result = await api.narrowAllowedPath(SAMPLE_PARENT)
  assert.deepEqual(
    result.folders.map((folder) => folder.path),
    [SAMPLE_PROJECT]
  )
  assert.deepEqual(result.skipped, [])
  const projects = await api.listProjects()
  assert.ok(projects.some((project) => project.path === SAMPLE_PROJECT))
  assert.ok(!projects.some((project) => project.path === API_PROJECT))
  assert.ok(!projects.some((project) => project.path === SAMPLE_PARENT))
  const skills = (await api.listSkills()).skills
  assert.ok(skills.some((skill) => skill.project_root === SAMPLE_PROJECT))
  assert.ok(!skills.some((skill) => skill.project_root === API_PROJECT))
})

test('only an existing grant can be narrowed', async () => {
  const { api } = await createDemo()
  await assert.rejects(
    () => api.narrowAllowedPath(SAMPLE_PROJECT),
    /not granted/i
  )
})

test('a rescan publishes matching start and completion events and clears in-progress state', async () => {
  const { api } = await createDemo({ actionDelayMs: 10 })
  assert.equal(typeof api.onScanStarted, 'function')
  const starts: { id: number; isStartup: boolean }[] = []
  const finishes: { id: number; summary: { outcome: string } }[] = []
  api.onScanStarted((activity) => starts.push(activity))
  api.onScanComplete((finished) => finishes.push(finished))
  const scan = api.rescan()
  assert.equal((await api.listSkills()).scanActivity?.id, starts[0].id)
  await scan
  assert.equal(starts[0].isStartup, false)
  assert.equal(finishes[0].id, starts[0].id)
  assert.equal(finishes[0].summary.outcome, 'complete')
  assert.equal((await api.listSkills()).scanActivity, null)
})

test('a granted missing project reports unknown plugin enablement and blocks actions', async () => {
  const { api } = await createDemo({ scenario: 'projects-missing' })
  const plugin = await api.getPluginDetail('frontend', 'team-tools')
  const install = plugin!.plugin.installs.find(
    (row) => row.scope === 'project'
  )!
  assert.equal(install.project_missing, true)
  assert.equal(install.enablement_known, false)
  const result = await api.disablePlugin({
    name: 'frontend',
    marketplace: 'team-tools',
    scope: 'project',
    projectPath: SAMPLE_PROJECT
  })
  assert.equal(result.ok, false)
  assert.match(result.stderr!, /missing/)
})

test('revoking access while a scoped action is pending prevents the mutation', async () => {
  const { api } = await createDemo({ actionDelayMs: 10 })
  const action = api.disablePlugin({
    name: 'frontend',
    marketplace: 'team-tools',
    scope: 'project',
    projectPath: SAMPLE_PROJECT
  })
  await api.revokeAllowedPath(SAMPLE_PARENT)
  assert.equal((await action).ok, false)
  const detail = await api.getPluginDetail('frontend', 'team-tools')
  assert.equal(
    detail?.plugin.installs.find((row) => row.scope === 'project')
      ?.disabled_reason,
    null
  )
})

test('updating a shared plugin version preserves the skills still used by another install', async () => {
  const { api } = await createDemo()
  await api.pickAndAddFolders()
  assert.equal(
    (
      await api.updatePlugin({
        name: 'docs',
        marketplace: 'community',
        scope: 'local',
        projectPath: ADDITIONAL_PROJECT
      })
    ).ok,
    true
  )
  const detail = await api.getPluginDetail('docs', 'community')
  assert.equal(detail?.skills.length, 2)
  assert.ok(
    detail?.skills.some((skill) => skill.source_path.includes('\\2.0.1\\'))
  )
  assert.ok(
    detail?.skills.some((skill) => skill.source_path.includes('\\2.1.0\\'))
  )
})
