import assert from 'node:assert/strict'
import test from 'node:test'
import { createDemoApi } from './api.ts'
import { SAMPLE_PARENT, SAMPLE_PROJECT } from './fixtures.ts'
import { isWithinProjectPath } from '../../vendor/megatron/src/shared/project-path.ts'

const SIBLING_NAME = 'web-app:code-review'
const SYNCED_NAME = 'anthropic-skills:meeting-notes'

function demo() {
  return createDemoApi({
    now: new Date('2026-10-09T18:00:00Z'),
    actionDelayMs: 0
  }).api
}

async function codeReviewRows(api: ReturnType<typeof demo>) {
  const { skills } = await api.listSkills()
  const rows = skills.filter(({ name }) => name === 'code-review')
  return {
    global: rows.find(({ source_type }) => source_type === 'global')!,
    shadowed: rows.find(({ shadowed_by_skill_id }) => shadowed_by_skill_id)!
  }
}

test('a shadowed project skill keeps the use its own folder recorded', async () => {
  const api = demo()
  const { global, shadowed } = await codeReviewRows(api)
  assert.equal(shadowed.total_invocations, 1)
  const [use] = await api.openSkillHistory(shadowed.id)
  assert.equal(use.cwd, SAMPLE_PARENT)
  const globalHistory = await api.openSkillHistory(global.id)
  assert.equal(global.total_invocations, globalHistory.length)
  assert.ok(
    !globalHistory.some(
      ({ cwd, invoked_at }) => cwd === use.cwd && invoked_at === use.invoked_at
    )
  )
  const { usage } = (await api.openSkillMeta(shadowed.id))!
  assert.deepEqual(usage.byProject, [{ cwd: SAMPLE_PARENT, count: 1 }])
})

test('a sibling repository’s qualified name resolves through its recorded folder', async () => {
  const api = demo()
  const { shadowed } = await codeReviewRows(api)
  const { skills: usage } = await api.getUsageOverview()
  const row = usage.last7d.bySkill.find(
    ({ skillName }) => skillName === SIBLING_NAME
  )!
  assert.equal(row.resolution, 'installed')
  assert.equal(row.skillId, shadowed.id)
  const records = await api.getUsageSkillInvocations({
    startAt: usage.last7d.startAt,
    endAt: usage.last7d.endAt,
    skillName: SIBLING_NAME
  })
  assert.equal(records.length, 1)
  assert.equal(records[0].skillId, shadowed.id)
})

test('claude.ai-synced bucket skills carry the anthropic-skills name Claude Code calls them by', async () => {
  const api = demo()
  const { skills } = await api.listSkills()
  const synced = skills.find(({ name }) => name === SYNCED_NAME)!
  assert.equal(synced.source_type, 'global')
  assert.equal(synced.is_synced, 1)
  assert.match(
    synced.source_path,
    /\\\.claude\\skills\\synced\\[0-9a-f-]+_[0-9a-f-]+\\meeting-notes$/
  )
  assert.ok(synced.total_invocations > 0)
  const { skills: usage } = await api.getUsageOverview()
  const row = usage.last30d.bySkill.find(
    ({ skillName }) => skillName === SYNCED_NAME
  )!
  assert.equal(row.resolution, 'installed')
  assert.equal(row.skillId, synced.id)
})

test('every recorded use is credited to at most one listed skill', async () => {
  const api = demo()
  const { skills } = await api.listSkills()
  const { skills: usage } = await api.getUsageOverview()
  const window = usage.last30d
  const records = await api.getUsageSkillInvocations({
    startAt: window.startAt,
    endAt: window.endAt
  })
  const owned = records.filter(({ skillId }) => skillId !== null)
  for (const skill of skills) {
    const credited = owned.filter(({ skillId }) => skillId === skill.id)
    const history = (await api.openSkillHistory(skill.id)).filter(
      ({ invoked_at }) =>
        invoked_at >= window.startAt && invoked_at < window.endAt
    )
    assert.equal(credited.length, history.length, skill.name)
  }
  assert.ok(
    owned.some(({ cwd }) => isWithinProjectPath(cwd, SAMPLE_PROJECT)),
    'The sample keeps project-scoped uses.'
  )
})
